// Select recorded Contact results. No validation or update implementation runs here.
(() => {
  'use strict';

  document.querySelectorAll('[data-assurance-explorer]').forEach(explorer => {
    const controls = explorer.querySelector('[data-assurance-controls]');
    const radios = [...explorer.querySelectorAll('input[name="assurance-inputs"]')];
    const field = explorer.querySelector('[data-assurance-field-select]');
    const reset = explorer.querySelector('[data-assurance-reset]');
    const announcement = explorer.querySelector('[data-assurance-announcement]');
    const staticNote = explorer.querySelector('[data-assurance-static-note]');
    const scenarios = [...explorer.querySelectorAll('[data-assurance-scenario]')];
    if (!controls || !radios.length || !field || !reset || !announcement || !scenarios.length) return;

    const selectedInputs = () => radios.find(radio => radio.checked)?.value;
    function availableScenarios() {
      return scenarios.filter(scenario => scenario.dataset.inputs === selectedInputs());
    }

    function selectFields(preferred) {
      const available = availableScenarios();
      const options = available.map(scenario => {
        const option = document.createElement('option');
        option.value = scenario.dataset.field;
        option.textContent = scenario.dataset.fieldLabel;
        return option;
      });
      field.replaceChildren(...options);
      field.value = available.some(scenario => scenario.dataset.field === preferred)
        ? preferred : 'address';
    }

    function show(announce = true) {
      const selected = availableScenarios().find(scenario => scenario.dataset.field === field.value);
      if (!selected) return;
      scenarios.forEach(scenario => {
        scenario.hidden = scenario !== selected;
        if (scenario === selected) scenario.setAttribute('data-active', 'true');
        else scenario.removeAttribute('data-active');
      });
      if (announce) announcement.textContent = selected.dataset.announcement;
    }

    radios.forEach(radio => radio.addEventListener('change', () => {
      selectFields(field.value);
      show();
    }));
    field.addEventListener('change', () => show());
    reset.addEventListener('click', () => {
      radios.forEach(radio => { radio.checked = radio.value === 'earlier'; });
      selectFields('address');
      show();
    });

    selectFields('address');
    show(false);
    controls.hidden = false;
    if (staticNote) staticNote.hidden = true;
  });
})();
