// One lazy Python runtime per panel. The launcher owns all application-specific behavior.
(() => {
  "use strict";

  document.querySelectorAll("[data-live-app]").forEach((host) => {
    if (typeof WebAssembly !== "object") return;
    const part = (name) => host.querySelector("[data-live-" + name + "]");
    const start = part("start"),
      back = part("back"),
      stage = part("stage"),
      status = part("status");
    const help = part("help"),
      wait = part("wait"),
      progress = part("progress");
    const minimum = Number(host.dataset.liveMinWidth) || 0;
    const address = (name) => new URL(host.dataset[name], document.baseURI).href;
    const preference = () => host.querySelector("[data-live-rest] input:checked")?.value || "";
    stage.style.minWidth = minimum + "px";
    let pending,
      report = "",
      failed = false;

    function show(state) {
      const running = state === "running",
        loading = state === "loading";
      host.dataset.liveState = state;
      start.hidden = state !== "resting";
      back.hidden = !(loading || running);
      stage.inert = !running;
      wait.hidden = !loading;
      if (!loading) progress.textContent = "";
      status.textContent = failed ? host.dataset.liveFailed : running ? report : "";
      host.querySelectorAll("[data-live-when]").forEach((element) => {
        element.hidden = element.dataset.liveWhen !== (running ? "running" : "resting");
      });
    }

    async function load() {
      const runtime = address("liveRuntime");
      const { loadPyodide } = await import(runtime + "pyodide.mjs");
      const python = await loadPyodide({ indexURL: runtime, stdout() {}, stderr() {} });
      progress.textContent = host.dataset.liveUnpacking;
      const [archive, launcher] = await Promise.all(
        [address("liveArchive"), address("liveLauncher")].map(async (url) => {
          const response = await fetch(url);
          if (!response.ok) throw new Error(url + " " + response.status);
          return response;
        })
      );
      python.unpackArchive(await archive.arrayBuffer(), "zip", { extractDir: "/app" });
      return { python, source: await launcher.text() };
    }

    async function open() {
      show("loading");
      back.focus({ preventScroll: true });
      try {
        // Reopening while a request is pending shares the same download. If the
        // visitor has left the panel, defer Qt startup until it is visible again.
        if (!host.liveApp) {
          if (!progress.textContent) progress.textContent = host.dataset.liveLoading;
          pending ??= load();
          const { python, source } = await pending;
          if (host.dataset.liveState !== "loading") return;
          progress.textContent = host.dataset.livePreparing;
          python._module.qtContainerElements = [stage];
          python.globals.set("panel_input", host.dataset.liveInput);
          python.globals.set("panel_report", (text) => {
            report = text;
            if (host.dataset.liveState === "running") status.textContent = report;
          });
          python.runPython(source);
          host.liveApp = { python };
          pending = null;
        }
        const { python } = host.liveApp;
        python.globals.set("panel_choice", preference());
        python.runPython("panel_open(panel_choice)");
        show("running");
      } catch {
        failed = true;
        const restore = document.activeElement === back;
        show("failed");
        if (restore) help.focus({ preventScroll: true });
      }
    }

    function close() {
      if (host.liveApp) host.liveApp.python.runPython("panel_pause()");
      show(failed ? "failed" : "resting");
    }

    help.addEventListener("click", () => {
      const details = document.getElementById(help.getAttribute("aria-controls"));
      details.hidden = !details.hidden;
      help.setAttribute("aria-expanded", String(!details.hidden));
    });
    // Native buttons in the disclosure also reach the canvas controls by keyboard.
    host.querySelectorAll("[data-live-command]").forEach((button) => {
      button.addEventListener("click", () => {
        const { python } = host.liveApp;
        python.globals.set("panel_command", button.dataset.liveCommand);
        python.runPython("panel_invoke(panel_command)");
      });
    });
    start.addEventListener("click", open);
    back.addEventListener("click", () => {
      close();
      start.focus({ preventScroll: true });
    });

    function resize() {
      const enabled = host.clientWidth >= minimum;
      if (!enabled && host.hasAttribute("data-live-enabled")) close();
      host.toggleAttribute("data-live-enabled", enabled);
      part("tools").hidden = !enabled;
    }
    show("resting");
    resize();
    new ResizeObserver(resize).observe(host);
  });
})();
