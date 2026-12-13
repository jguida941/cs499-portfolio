(() => {
  'use strict';
  const links = document.querySelectorAll('[data-image-preview]');
  if (!links.length) return;
  links.forEach(link => {
    const image = link.querySelector('img');
    if (!image) return;
    const notice = document.createElement('div');
    notice.className = 'media-notice'; notice.hidden = true;
    const message = document.createElement('p'); message.setAttribute('role', 'status');
    const retry = document.createElement('button');
    retry.type = 'button'; retry.className = 'button'; retry.textContent = 'Retry image';
    notice.append(message, retry); link.after(notice);
    const fail = () => {
      link.hidden = true; notice.hidden = false;
      message.textContent = 'This screenshot could not be loaded. The case study and source remain available below.';
    };
    image.addEventListener('error', fail);
    image.addEventListener('load', () => {
      if (!image.naturalWidth) return;
      const returnFocus = document.activeElement === retry;
      link.hidden = false; notice.hidden = true;
      if (returnFocus) link.focus();
    });
    retry.addEventListener('click', () => {
      image.loading = 'eager';
      message.textContent = 'Loading screenshot…'; image.src = link.href;
    });
    if (image.complete && !image.naturalWidth) fail();
  });
  if (!window.HTMLDialogElement) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'screenshot-dialog'; dialog.setAttribute('aria-label', 'Artifact screenshot');
  const bar = document.createElement('div'); bar.className = 'dialog-bar';
  const close = document.createElement('button');
  close.className = 'button'; close.type = 'button'; close.textContent = 'Close image';
  const media = document.createElement('div'); media.className = 'screenshot-media';
  const caption = document.createElement('p'); caption.className = 'minor';
  bar.append(close); dialog.append(bar, media, caption); document.body.append(dialog);
  let trigger, request = 0, timeout;
  function load() {
    const current = ++request;
    window.clearTimeout(timeout);
    const status = document.createElement('p'); status.setAttribute('role', 'status');
    status.textContent = 'Loading screenshot…';
    media.replaceChildren(status); media.setAttribute('aria-busy', 'true');
    const image = document.createElement('img');
    const original = trigger.querySelector('img');
    image.alt = original.alt; image.width = original.width; image.height = original.height;
    image.hidden = true;
    const fail = () => {
      if (current !== request) return;
      request += 1; window.clearTimeout(timeout); media.setAttribute('aria-busy', 'false');
      status.textContent = 'This screenshot could not be loaded. You can retry or return to the case study.';
      const retry = document.createElement('button');
      retry.type = 'button'; retry.className = 'button'; retry.textContent = 'Retry image';
      retry.addEventListener('click', () => { load(); close.focus(); });
      media.replaceChildren(status, retry);
    };
    image.addEventListener('load', () => {
      if (current !== request || !image.isConnected) return;
      window.clearTimeout(timeout); status.remove(); image.hidden = false;
      media.setAttribute('aria-busy', 'false');
    }, { once: true });
    image.addEventListener('error', fail, { once: true });
    media.append(image); timeout = window.setTimeout(fail, 12000); image.src = trigger.href;
  }
  links.forEach(link => link.addEventListener('click', event => {
    event.preventDefault(); trigger = link;
    caption.textContent = link.closest('figure')?.querySelector('figcaption')?.textContent || '';
    dialog.showModal(); load(); close.focus();
  }));
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    request += 1; window.clearTimeout(timeout); media.replaceChildren(); trigger?.focus();
  });
})();
