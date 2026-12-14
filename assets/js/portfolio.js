(() => {
  "use strict";
  const links = document.querySelectorAll("[data-image-preview]");
  if (!links.length) return;
  links.forEach((link) => {
    const image = link.querySelector("img");
    if (!image) return;
    const notice = document.createElement("div");
    notice.className = "media-notice";
    notice.hidden = true;
    const message = document.createElement("p");
    message.setAttribute("role", "status");
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "button";
    retry.textContent = "Retry image";
    notice.append(message, retry);
    link.after(notice);
    const fail = () => {
      link.hidden = true;
      notice.hidden = false;
      message.textContent =
        "This screenshot could not be loaded. The case study and source remain available below.";
    };
    image.addEventListener("error", fail);
    image.addEventListener("load", () => {
      if (!image.naturalWidth) return;
      const returnFocus = document.activeElement === retry;
      link.hidden = false;
      notice.hidden = true;
      if (returnFocus) link.focus();
    });
    retry.addEventListener("click", () => {
      image.loading = "eager";
      message.textContent = "Loading screenshot…";
      image.src = link.href;
    });
    if (image.complete && !image.naturalWidth) fail();
  });
  if (!window.HTMLDialogElement) return;
  const dialog = document.createElement("dialog");
  dialog.className = "screenshot-dialog";
  dialog.setAttribute("aria-label", "Artifact screenshot");
  const bar = document.createElement("div");
  bar.className = "dialog-bar";
  const close = document.createElement("button");
  close.className = "button";
  close.type = "button";
  close.textContent = "Close image";
  const media = document.createElement("div");
  media.className = "screenshot-media";
  const caption = document.createElement("p");
  caption.className = "minor";
  bar.append(close);
  dialog.append(bar, media, caption);
  document.body.append(dialog);
  let trigger,
    request = 0,
    timeout;
  function load() {
    const current = ++request;
    window.clearTimeout(timeout);
    const status = document.createElement("p");
    status.setAttribute("role", "status");
    status.textContent = "Loading screenshot…";
    media.replaceChildren(status);
    media.setAttribute("aria-busy", "true");
    const image = document.createElement("img");
    const original = trigger.querySelector("img");
    image.alt = original.alt;
    image.width = original.width;
    image.height = original.height;
    image.hidden = true;
    const fail = () => {
      if (current !== request) return;
      request += 1;
      window.clearTimeout(timeout);
      media.setAttribute("aria-busy", "false");
      status.textContent = "This screenshot could not be loaded. You can retry or return to the case study.";
      const retry = document.createElement("button");
      retry.type = "button";
      retry.className = "button";
      retry.textContent = "Retry image";
      retry.addEventListener("click", () => {
        load();
        close.focus();
      });
      media.replaceChildren(status, retry);
    };
    image.addEventListener(
      "load",
      () => {
        if (current !== request || !image.isConnected) return;
        window.clearTimeout(timeout);
        status.remove();
        image.hidden = false;
        media.setAttribute("aria-busy", "false");
      },
      { once: true }
    );
    image.addEventListener("error", fail, { once: true });
    media.append(image);
    timeout = window.setTimeout(fail, 12000);
    image.src = trigger.href;
  }
  links.forEach((link) =>
    link.addEventListener("click", (event) => {
      event.preventDefault();
      trigger = link;
      caption.textContent = link.closest("figure")?.querySelector("figcaption")?.textContent || "";
      dialog.showModal();
      load();
      close.focus();
    })
  );
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    request += 1;
    window.clearTimeout(timeout);
    media.replaceChildren();
    trigger?.focus();
  });
})();

// Engineering perspectives enhance the complete, readable HTML examples.
(() => {
  "use strict";
  const root = document.querySelector("[data-perspective]");
  if (!root) return;
  const tabs = [...root.querySelectorAll("[data-perspective-tab]")];
  const panels = [...root.querySelectorAll("[data-perspective-panel]")];
  if (!tabs.length || tabs.length !== panels.length) return;
  if (
    tabs.some((tab) => !panels.some((panel) => panel.dataset.perspectivePanel === tab.dataset.perspectiveTab))
  )
    return;
  const select = (active, focus = false) => {
    tabs.forEach((tab) => {
      const selected = tab === active;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
    });
    panels.forEach((panel) => {
      panel.hidden = panel.dataset.perspectivePanel !== active.dataset.perspectiveTab;
    });
    if (focus) active.focus();
  };
  tabs.forEach((tab, index) => {
    const panel = panels.find((item) => item.dataset.perspectivePanel === tab.dataset.perspectiveTab);
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", panel.id);
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", tab.id);
    panel.tabIndex = 0;
    tab.addEventListener("click", () => select(tab));
    tab.addEventListener("keydown", (event) => {
      let next;
      if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
      else if (event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = tabs.length - 1;
      else return;
      event.preventDefault();
      select(tabs[next], true);
    });
  });
  const defaultTab =
    tabs.find((tab) => tab.dataset.perspectiveTab === root.dataset.perspectiveDefault) || tabs[0];
  select(defaultTab);
  document.querySelectorAll("[data-perspective-target]").forEach((link) => {
    const target = tabs.find((tab) => tab.dataset.perspectiveTab === link.dataset.perspectiveTarget);
    if (target) link.addEventListener("click", () => select(target));
  });
  root.classList.add("perspective-enhanced");
  root.querySelector(".perspective-tabs").hidden = false;
})();

// Reading aids. Every page works without this block: disclosures and in-page links are plain HTML.
(() => {
  "use strict";
  // A link never lands on hidden content: open any disclosure that holds its target.
  const reveal = () => {
    let id = "";
    try {
      id = decodeURIComponent(location.hash.slice(1));
    } catch (error) {
      return;
    }
    const target = id && document.getElementById(id);
    if (!target) return;
    let opened = false;
    const own = target.querySelector(":scope > details.reader");
    if (own && !own.open) {
      own.open = true;
    }
    for (
      let box = target.closest("details");
      box;
      box = box.parentElement && box.parentElement.closest("details")
    ) {
      if (!box.open) {
        box.open = true;
        opened = true;
      }
    }
    if (opened) target.scrollIntoView();
  };
  window.addEventListener("hashchange", reveal);
  reveal();
  document.querySelectorAll('a[href="#narrative"]').forEach((link) =>
    link.addEventListener("click", () => {
      const reader = document.querySelector("#narrative > details.reader");
      if (reader) reader.open = true;
    })
  );
  window.addEventListener("beforeprint", () =>
    document.querySelectorAll("details").forEach((box) => {
      box.open = true;
    })
  );

  // Mark the section being read in the case-study section bar.
  const bar = document.querySelector(".section-nav");
  if (!bar) return;
  const pairs = [];
  bar.querySelectorAll('a[href^="#"]').forEach((link) => {
    const section = document.getElementById(link.hash.slice(1));
    if (section) pairs.push([section, link]);
  });
  let current = null,
    queued = false;
  const mark = () => {
    queued = false;
    // The reading line sits just under the bar once it is stuck to the top; before that, no section is current.
    const line = Math.min(bar.getBoundingClientRect().bottom, bar.offsetHeight) + 48;
    let found = null;
    pairs.forEach(([section, link]) => {
      if (section.getBoundingClientRect().top <= line) found = link;
    });
    if (found === current) return;
    if (current) current.removeAttribute("aria-current");
    current = found;
    if (!current) return;
    current.setAttribute("aria-current", "location");
    const left = current.offsetLeft,
      right = left + current.offsetWidth; // the sticky bar is the offset parent
    if (left < bar.scrollLeft) bar.scrollLeft = left - 16;
    else if (right > bar.scrollLeft + bar.clientWidth) bar.scrollLeft = right - bar.clientWidth + 16;
  };
  const request = () => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(mark);
    }
  };
  window.addEventListener("scroll", request, { passive: true });
  window.addEventListener("resize", request);
  mark();
})();
