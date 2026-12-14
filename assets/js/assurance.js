// UI for the editable Contact illustration. Native Java evidence stays separate.
(() => {
  "use strict";

  const root = document.querySelector("[data-contact-lab]");
  const model = globalThis.ContactUpdateModel;
  if (!root || !model) return;

  const config = JSON.parse(root.querySelector("[data-contact-config]").textContent);
  const fields = config.fields;
  const original = config.initial;
  const form = root.querySelector("[data-contact-form]");
  const inputGroup = root.querySelector("[data-contact-fields]");
  const inputs = new Map(
    [...root.querySelectorAll("[data-contact-input]")].map((input) => [input.dataset.contactInput, input])
  );
  const preset = root.querySelector("[data-contact-preset]");
  const hint = root.querySelector("[data-contact-hint]");
  const reset = root.querySelector("[data-contact-reset]");
  const grid = root.querySelector("[data-contact-result-grid]");
  const empty = root.querySelector("[data-contact-empty]");
  const emptyTitle = root.querySelector("[data-contact-empty-title]");
  const emptyCopy = root.querySelector("[data-contact-empty-copy]");
  const summary = root.querySelector("[data-contact-run-summary]");
  const lesson = root.querySelector("[data-contact-lesson]");
  const lessonTitle = root.querySelector("[data-contact-lesson-title]");
  const lessonCopy = root.querySelector("[data-contact-lesson-copy]");
  const announcement = root.querySelector("[data-contact-announcement]");
  let hasRun = false;

  summary.id = "contact-update-message";

  function clearResults(title, copy, announce) {
    hasRun = false;
    grid.hidden = true;
    lesson.hidden = true;
    summary.hidden = true;
    summary.textContent = "";
    empty.hidden = false;
    emptyTitle.textContent = title;
    emptyCopy.textContent = copy;
    inputs.forEach((input) => {
      input.removeAttribute("aria-invalid");
      input.removeAttribute("aria-describedby");
    });
    if (announce) announcement.textContent = title + " " + copy;
  }

  function loadPreset(id, announce = true) {
    const chosen = config.presets.find((item) => item.id === id);
    if (!chosen) return;
    fields.forEach((field) => {
      inputs.get(field.key).value = chosen.values[field.key];
    });
    preset.value = chosen.id;
    hint.textContent = chosen.hint;
    clearResults(
      "Run the update to compare.",
      "Both versions receive the same inputs. Watch what happens to the stored contact.",
      false
    );
    if (announce) announcement.textContent = chosen.label + " loaded. Run both implementations to compare.";
  }

  function fieldLabel(key) {
    return fields.find((field) => field.key === key).label;
  }

  function readableError(result) {
    const label = fieldLabel(result.rejectedField);
    if (result.message.endsWith("must not be null or blank")) return label + " cannot be blank.";
    if (result.message === "phone must only contain digits 0-9") return "Phone must contain only digits 0–9.";
    if (result.message === "phone must be exactly 10 digits") return "Phone must contain exactly 10 digits.";
    return label + " must be 1–" + (result.rejectedField === "address" ? "30" : "10") + " characters.";
  }

  function renderResult(variant, result) {
    const card = root.querySelector('[data-contact-result="' + variant + '"]');
    const changed = fields.filter((field) => result.stored[field.key] !== original[field.key]);
    const broken = result.status === "rejected" && changed.length > 0;
    card.dataset.outcome = result.status === "accepted" ? "accepted" : broken ? "broken" : "kept";
    card.querySelector("[data-contact-verdict]").textContent =
      result.status === "accepted" ? "Update saved" : broken ? "× Check fails" : "✓ Check passes";
    const rows = fields.map((field) => {
      const row = document.createElement("div");
      row.className = "contact-value contact-value-" + field.key;
      const term = document.createElement("dt");
      term.textContent = field.label;
      const definition = document.createElement("dd");
      const value = document.createElement("span");
      value.dataset.storedValue = field.key;
      value.textContent = result.stored[field.key];
      definition.append(value);
      if (broken && result.stored[field.key] !== original[field.key]) {
        row.dataset.unintended = "true";
        const note = document.createElement("span");
        note.className = "contact-change-note";
        note.textContent = "Was " + original[field.key] + " · changed before rejection";
        definition.append(note);
      }
      row.append(term, definition);
      return row;
    });
    card.querySelector("[data-contact-values]").replaceChildren(...rows);
    return changed;
  }

  function explain(correct, incorrect, changed) {
    if (correct.status === "accepted") {
      return [
        "Both versions save the update.",
        "All four values are valid, so these changes are expected. To test whether a rejected update leaves anything behind, load “Reveal the bug”."
      ];
    }
    if (changed.length) {
      if (changed.length === 1) {
        const field = changed[0];
        return [
          "These inputs expose the bug.",
          "The incorrect version saved “" +
            incorrect.stored[field.key] +
            "” before rejecting the " +
            fieldLabel(incorrect.rejectedField).toLowerCase() +
            ". The correct version kept “" +
            original[field.key] +
            "”. A test can now see the difference."
        ];
      }
      return [
        "These inputs expose the bug.",
        "The incorrect version changed " +
          changed.length +
          " fields before rejecting the " +
          fieldLabel(incorrect.rejectedField).toLowerCase() +
          ". The correct version kept the whole original contact. A test can now see the difference."
      ];
    }
    if (incorrect.rejectedField === fields[0].key) {
      return [
        "This input stops both versions before any change.",
        "The first name is invalid, so neither version reaches a field it can save. Try a valid new name and a blank address to expose the mistake."
      ];
    }
    return [
      "Both pass this check. The bug is hidden.",
      "The incorrect version saves earlier fields before it rejects the " +
        fieldLabel(incorrect.rejectedField).toLowerCase() +
        ". Here those values are already in the record, so nothing looks different. A different name makes the mistake visible."
    ];
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const proposed = Object.fromEntries(fields.map((field) => [field.key, inputs.get(field.key).value]));
    try {
      const correct = model.runUpdate(original, proposed, "correct");
      const incorrect = model.runUpdate(original, proposed, "incorrect");
      if (correct.status !== incorrect.status || correct.message !== incorrect.message) {
        throw new Error("The demonstration strategies returned inconsistent validation outcomes.");
      }
      inputs.forEach((input) => {
        input.removeAttribute("aria-invalid");
        input.removeAttribute("aria-describedby");
      });
      renderResult("correct", correct);
      const changed = renderResult("incorrect", incorrect);
      const explanation = explain(correct, incorrect, changed);
      summary.textContent =
        correct.status === "rejected"
          ? "Both rejected the update. " + readableError(correct)
          : "Both accepted the update.";
      if (correct.rejectedField) {
        const rejected = inputs.get(correct.rejectedField);
        rejected.setAttribute("aria-invalid", "true");
        rejected.setAttribute("aria-describedby", summary.id);
      }
      lessonTitle.textContent = explanation[0];
      lessonCopy.textContent = explanation[1];
      empty.hidden = true;
      grid.hidden = false;
      summary.hidden = false;
      lesson.hidden = false;
      hasRun = true;
      announcement.textContent = summary.textContent + " " + explanation.join(" ");
    } catch (error) {
      clearResults(
        "The demonstration could not run.",
        "Your entries are still here. The recorded Java evidence below remains available.",
        true
      );
    }
  });

  form.addEventListener("input", (event) => {
    if (!event.target.matches("[data-contact-input]")) return;
    preset.value = "custom";
    hint.textContent = "Your own inputs. Every run starts from the original contact.";
    const announce = hasRun;
    clearResults(
      "Run the updated values.",
      "See what each version keeps with the values you entered.",
      announce
    );
  });
  preset.addEventListener("change", () => loadPreset(preset.value));
  reset.addEventListener("click", () => loadPreset(config.defaultPreset));
  loadPreset(config.defaultPreset, false);
  inputGroup.disabled = false;
  root.querySelector("[data-contact-fallback]").hidden = true;
})();
