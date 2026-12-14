// Choose which recorded send mode to read. Every value is already in the HTML.
(() => {
  const trace = document.querySelector(".vd-trace");
  if (!trace) return;
  const group = trace.querySelector(".vd-switch");
  const buttons = [...group.querySelectorAll("button")];
  const panels = [...trace.querySelectorAll("[data-vd-panel]")];
  const notes = [...trace.querySelectorAll("[data-vd-note]")];
  function show(button) {
    const mode = button.dataset.vdMode;
    for (const choice of buttons) choice.setAttribute("aria-pressed", String(choice === button));
    for (const panel of panels) panel.setAttribute("aria-hidden", String(panel.dataset.vdPanel !== mode));
    for (const note of notes) note.setAttribute("aria-hidden", String(note.dataset.vdNote !== mode));
  }
  buttons.forEach((button, i) => {
    button.addEventListener("click", () => show(button));
    button.addEventListener("keydown", (event) => {
      if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      const offset = event.key === "ArrowRight" ? 1 : -1;
      const next = buttons[(i + offset + buttons.length) % buttons.length];
      next.focus();
      show(next);
    });
  });
  // A link may name the mode. Anything else opens on Insert, where the repair is visible.
  const requested = new URL(location.href).searchParams.get("input");
  show(buttons.find((button) => button.dataset.vdMode === requested) || buttons[0]);
  group.hidden = false;
})();
