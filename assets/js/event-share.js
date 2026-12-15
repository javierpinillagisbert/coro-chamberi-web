(() => {
  document.querySelectorAll('[data-event-share]').forEach(control => {
    const native = control.querySelector('[data-share-native]');
    const copy = control.querySelector('[data-share-copy]');
    const status = control.querySelector('[data-share-status]');
    const fallback = control.querySelector('[data-share-fallback]');
    const field = fallback.querySelector('input');
    const data = { title: control.dataset.title, text: control.dataset.text, url: field.value };

    fallback.hidden = true;
    copy.hidden = false;
    function showLink() {
      fallback.hidden = false;
      field.focus();
      field.select();
      status.textContent = 'Copia el enlace del campo.';
    }
    copy.addEventListener('click', async () => {
      status.textContent = '';
      if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') { showLink(); return; }
      try {
        await navigator.clipboard.writeText(data.url);
        fallback.hidden = true;
        status.textContent = 'Enlace copiado.';
      } catch {
        showLink();
      }
    });

    try {
      if (typeof navigator.share !== 'function' ||
          (typeof navigator.canShare === 'function' && !navigator.canShare(data))) return;
    } catch { return; }
    native.hidden = false;
    native.addEventListener('click', async () => {
      status.textContent = '';
      try { await navigator.share(data); }
      catch (error) {
        if (error.name !== 'AbortError') status.textContent = 'Usa otra opción o copia el enlace.';
      }
    });
  });
})();
