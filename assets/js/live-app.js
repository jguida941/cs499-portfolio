// Runs one of the desktop applications inside a panel, on request.
// A panel opts in with data-live-app and names its runtime, archive and launcher. Nothing is
// fetched until the visitor asks. If anything fails, the panel keeps its resting content.
(() => {
  'use strict';

  document.querySelectorAll('[data-live-app]').forEach(host => {
    const part = name => host.querySelector('[data-live-' + name + ']');
    const start = part('start'), back = part('back'), stage = part('stage'), status = part('status');
    const minimum = Number(host.dataset.liveMinWidth) || 0;
    if (!start || !back || !stage || !status) return;
    if (typeof WebAssembly !== 'object' || host.clientWidth < minimum) return;

    const address = name => new URL(host.dataset[name], document.baseURI).href;
    const show = state => {
      host.dataset.liveState = state;
      const live = state === 'running';
      start.hidden = state === 'loading' || live || state === 'failed';
      back.hidden = !live;
      host.querySelectorAll('[data-live-when]').forEach(element => {
        element.hidden = element.dataset.liveWhen !== (live ? 'running' : state === 'loading' ? 'loading' : 'resting');
      });
    };
    let loaded = false;

    const load = async () => {
      const runtime = address('liveRuntime');
      const {loadPyodide} = await import(runtime + 'pyodide.mjs');
      const python = await loadPyodide({indexURL: runtime, stdout() {}, stderr() {}});
      const [archive, launcher] = await Promise.all([address('liveArchive'), address('liveLauncher')].map(async url => {
        const response = await fetch(url);
        if (!response.ok) throw new Error(url + ' ' + response.status);
        return response;
      }));
      python.unpackArchive(await archive.arrayBuffer(), 'zip', {extractDir: '/app'});
      // Qt draws into this element. It must have its size before the application starts.
      python._module.qtContainerElements = [stage];
      python.runPython(await launcher.text());
      host.liveApp = {python};
    };

    start.addEventListener('click', async () => {
      if (loaded) { show('running'); back.focus(); return; }
      show('loading');
      status.textContent = host.dataset.liveLoading || 'Loading the application.';
      try {
        await load();
        loaded = true;
        status.textContent = '';
        show('running');
        back.focus();
      } catch (error) {
        show('failed');
        status.textContent = host.dataset.liveFailed || 'The application could not start in this browser.';
      }
    });
    back.addEventListener('click', () => { show('resting'); start.focus(); });

    show('resting');
  });
})();
