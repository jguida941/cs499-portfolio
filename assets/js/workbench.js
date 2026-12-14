// Read-only review. Only the shared JavaScript model executes visitor inputs.
(() => {
  "use strict";
  const host = document.getElementById("workbench");
  if (!host) return;
  const { files, demo, revisions } = JSON.parse(document.getElementById("wb-data").textContent);
  const bench = host.querySelector(".wb");
  const get = (selector) => bench.querySelector(selector);
  const source = get(".wb-source");
  const code = source.querySelector(".wb-code");
  const compare = get("#compare");
  const filePicker = compare.querySelector("select");
  const revision = source.querySelector("select");
  const sidebar = get(".wb-sidebar");
  const panels = [...bench.querySelectorAll("article")];
  const links = [...sidebar.querySelectorAll("[data-view]")];
  const fileById = new Map(files.map((file) => [file.id, file]));
  const label = (key) => (key === "original" ? "Original" : "Enhanced") + " · " + revisions[key];
  for (const key of ["enhanced", "original"]) revision.add(new Option(label(key), key));
  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  // Preserve raw line endings in the payload and normalize only for display.
  const displayLines = (rows) => rows.map((line) => line.replace(/\r$/, ""));

  // Code is always text. Token coloring is a reading aid, not a Java parser.
  function lineOfCode(text, number, mark = "") {
    const row = element("div", "wb-line " + mark);
    const gutter = element("span", "wb-number", number);
    gutter.setAttribute("aria-hidden", "true");
    const content = element("code", "");
    row.append(gutter, content);
    const pattern =
      /(\/\/.*|\/\*.*|^\s*\*.*)|("(?:[^"\\]|\\.)*")|(\b(?:final|public|class|private|void|static|return|if|new|throw|this|null|boolean|import|package)\b)|(\b[A-Z]\w*)|(\b\w+(?=\())/g;
    let end = 0;
    for (const match of text.matchAll(pattern)) {
      const type = ["comment", "string", "keyword", "type", "method"][match.slice(1).findIndex(Boolean)];
      content.append(text.slice(end, match.index), element("span", "tok-" + type, match[0]));
      end = match.index + match[0].length;
    }
    content.append(text.slice(end));
    return row;
  }

  function jumpToNote() {
    const marker = code.querySelector(".marked");
    code.scrollTop = marker.offsetTop - 2 * marker.offsetHeight;
    code.scrollLeft = 0;
  }

  let currentFile;
  const savedScroll = new Map();
  const selectedChanges = new Map();
  function drawSource(file) {
    currentFile = file;
    const key = revision.value;
    const [start, end] = file[key];
    get("#file-title").textContent = file.path.split("/").pop();
    get(".wb-path").textContent = file.path + " · L" + start + "–" + end;
    source.querySelector(".wb-note").textContent = file.note;
    const lines = displayLines(file.source[key]);
    if (!lines.at(-1)) lines.pop();
    code.replaceChildren(
      ...lines.map((text, i) => lineOfCode(text, i + 1, i + 1 >= start && i + 1 <= end ? "marked" : ""))
    );
    const position = savedScroll.get(file.id + key);
    if (position) code.scrollTo(...position);
    else jumpToNote();
  }
  code.addEventListener("scroll", () => {
    if (currentFile && !source.hidden)
      savedScroll.set(currentFile.id + revision.value, [code.scrollLeft, code.scrollTop]);
  });
  revision.addEventListener("change", () => drawSource(currentFile));
  get("[data-jump]").addEventListener("click", () => {
    jumpToNote();
    code.focus();
  });

  // Hunk coordinates were computed against the two curated revisions at build time.
  // One pair of grid cells per row keeps wrapped lines aligned across the split.
  let hunk = 0;
  function drawDiff(file, index) {
    currentFile = file;
    filePicker.value = file.id;
    const lines = [file.source.original, file.source.enhanced].map(displayLines);
    hunk =
      index ??
      Math.max(
        0,
        file.hunks.findIndex((group) =>
          group.some(([, , , start, stop]) => start < file.enhanced[0] && stop >= file.enhanced[0])
        )
      );
    compare.querySelector(".wb-note").textContent = file.note;
    selectedChanges.set(file.id, hunk);
    const grid = get(".wb-diff");
    grid.replaceChildren(element("strong", "", label("original")), element("strong", "", label("enhanced")));
    for (const [operation, a, b, c, d] of file.hunks[hunk]) {
      const different = operation !== "equal";
      for (let i = 0; i < Math.max(b - a, d - c); i++) {
        grid.append(
          a + i < b
            ? lineOfCode(lines[0][a + i], a + i + 1, different ? "removed" : "")
            : element("div", "empty"),
          c + i < d
            ? lineOfCode(lines[1][c + i], c + i + 1, different ? "added" : "")
            : element("div", "empty")
        );
      }
    }
    grid.scrollTop = 0;
    get(".wb-pager span").textContent = "Change " + (hunk + 1) + " of " + file.hunks.length;
    get(".wb-pager").hidden = file.hunks.length === 1;
    get('[data-step="-1"]').disabled = hunk === 0;
    get('[data-step="1"]').disabled = hunk === file.hunks.length - 1;
    get(".wb-open").href = "#" + file.id;
    get(".wb-open").textContent = "Open " + file.path.split("/").pop() + " →";
  }
  filePicker.addEventListener("change", () =>
    drawDiff(fileById.get(filePicker.value), selectedChanges.get(filePicker.value))
  );
  bench
    .querySelectorAll("[data-step]")
    .forEach((button) =>
      button.addEventListener("click", () => drawDiff(currentFile, hunk + Number(button.dataset.step)))
    );

  function setupLab() {
    const form = get(".wb-controls");
    const input = get("#trial-name");
    const preset = demo.presets.find((p) => p.id === "reveal").values;
    const stored = demo.initial.firstName;
    const lesson = get(".wb-lesson");
    const toggle = get("[data-try]");
    const flow = get(".wb-flow");
    const model = globalThis.ContactUpdateModel;

    function prompt() {
      toggle.textContent = "Try " + (input.value === stored ? preset.firstName : stored);
    }
    function run(name) {
      input.value = name;
      input.removeAttribute("aria-invalid");
      prompt();
      try {
        const proposed = { ...preset, firstName: name };
        const good = model.runUpdate(demo.initial, proposed, "correct");
        const bad = model.runUpdate(demo.initial, proposed, "incorrect");
        if (
          good.status !== "rejected" ||
          bad.status !== "rejected" ||
          good.rejectedField !== bad.rejectedField ||
          !["firstName", "address"].includes(good.rejectedField) ||
          good.stored.firstName !== stored
        )
          throw new Error("Unexpected model result");
        const invalid = good.rejectedField === "firstName";
        const changed = bad.stored.firstName !== stored;
        const mode = invalid ? "invalid" : changed ? "different" : "same";
        flow.dataset.mode = mode;
        for (const [variant, result] of [
          ["correct", good],
          ["incorrect", bad]
        ]) {
          const out = get('[data-result="' + variant + '"]');
          out.querySelector("[data-name]").textContent = result.stored.firstName;
          out.querySelector("[data-verdict]").textContent = invalid
            ? "Stopped early"
            : result.stored.firstName === stored
              ? "Unchanged"
              : "Changed";
        }
        if (invalid) {
          input.setAttribute("aria-invalid", "true");
          lesson.textContent =
            good.message.replace(/^firstName/, "First name") +
            ". Both versions stop before checking the address. Try a short name.";
        } else if (changed) {
          lesson.textContent =
            "Both reject the edit. The faulty example saves “" +
            bad.stored.firstName +
            "” before checking the address. Try “" +
            stored +
            "” to see how a test can miss this.";
        } else {
          lesson.textContent =
            "Both checks pass. Writing “" +
            stored +
            "” over “" +
            stored +
            "” hides the mistake. Try a different first name to expose it.";
        }
        // Animate the two paths only in response to an explicit comparison.
        if (!get("#lab").hidden) {
          flow.classList.remove("routing");
          void flow.offsetWidth;
          flow.classList.add("routing");
        }
      } catch {
        form.hidden = flow.hidden = true;
        lesson.textContent =
          "The browser model is unavailable. You can still inspect the source and recorded Java evidence.";
      }
    }
    input.addEventListener("input", () => {
      input.removeAttribute("aria-invalid");
      prompt();
      flow.classList.remove("routing");
      flow.dataset.mode = "pending";
      bench.querySelectorAll("[data-result] [data-name]").forEach((node) => {
        node.textContent = "—";
      });
      bench.querySelectorAll("[data-verdict]").forEach((node) => {
        node.textContent = "Pending";
      });
      lesson.textContent = "The input changed. Run the comparison to check the saved name.";
    });
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      run(input.value);
    });
    form.addEventListener("reset", (event) => {
      event.preventDefault();
      run(preset.firstName);
    });
    toggle.addEventListener("click", () => run(input.value === stored ? preset.firstName : stored));
    run(preset.firstName);
  }

  const dialog = document.querySelector(".wb-dialog");
  const expand = get("[data-expand]");
  // Reparenting resets scroll, and the same source wraps differently at each width.
  // Restore a line, not a pixel offset. Capture it before the dialog is hidden.
  function setExpanded(open) {
    const pane = !source.hidden ? code : !compare.hidden ? get(".wb-diff") : null;
    const anchor =
      pane &&
      [...pane.querySelectorAll(".wb-line")].find(
        (line) =>
          line.offsetTop + line.offsetHeight >
          pane.scrollTop + (pane === code ? 0 : pane.firstChild.offsetHeight)
      );
    const offset = anchor && anchor.offsetTop - pane.scrollTop;
    if (!open) dialog.close();
    (open ? dialog : host).append(bench);
    expand.title = open ? "Restore workbench" : "Expand workbench";
    expand.setAttribute("aria-label", expand.title);
    if (open) dialog.showModal();
    if (anchor) pane.scrollTop = anchor.offsetTop - offset;
    expand.focus({ preventScroll: true });
  }
  expand.hidden = !dialog.showModal;
  expand.addEventListener("click", () => setExpanded(!dialog.open));
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    setExpanded(false);
  });

  function show(key, focus = false) {
    const file = fileById.get(key);
    const panel = file ? source : panels.find((p) => p.id === key);
    if (!panel) return;
    for (const item of panels) item.hidden = item !== panel;
    for (const link of links) {
      if (link.hash === "#" + key) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
    if (file) drawSource(file);
    if (panel === compare) {
      const chosen = currentFile || fileById.get("service");
      drawDiff(chosen, selectedChanges.get(chosen.id));
    }
    if (
      focus ||
      (matchMedia("(max-width: 960px)").matches &&
        !sidebar.hidden &&
        sidebar.contains(document.activeElement))
    ) {
      const title = panel.querySelector("h2");
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
      if (title.getBoundingClientRect().top < 0 || title.getBoundingClientRect().bottom > innerHeight)
        title.scrollIntoView({ block: "start" });
    }
  }
  setupLab();
  sidebar.hidden = false;
  get(".wb-fallback").hidden = true;
  get(".wb-evidence [data-view]").hidden = false;
  const view = () => links.find((link) => link.hash === location.hash)?.hash.slice(1);
  show(view() || "lab");
  bench.addEventListener("click", (event) => {
    const link = event.target.closest("a[data-view]");
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (location.hash !== link.hash) history.pushState(null, "", link.hash);
    show(link.hash.slice(1), !sidebar.contains(link));
  });
  window.addEventListener("popstate", () => {
    if (dialog.open && location.hash && !view()) setExpanded(false);
    if (view() || !location.hash) show(view() || "lab");
  });
})();
