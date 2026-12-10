(() => {
  document.querySelectorAll('[data-instagram-share]').forEach(panel => {
    if (location.hash === '#' + panel.id) panel.open = true;
    if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function' || typeof File !== 'function') return;
    const status = panel.querySelector('[data-instagram-status]');
    let started = false;
    async function prepare() {
      if (!panel.open || started) return;
      started = true;
      const formats = panel.querySelectorAll('.instagram-share-formats > div');
      await Promise.all(Array.from(formats, async row => {
        const link = row.querySelector('[data-instagram-download]');
        const button = row.querySelector('[data-instagram-native]');
        try {
          const resp = await fetch(link.href, { credentials: 'omit' });
          if (!resp.ok) return;
          const blob = await resp.blob();
          if (!blob.size || !/^image\//i.test(blob.type)) return;
          const file = new File([blob], link.href.split('/').pop(), { type: blob.type });
          if (!navigator.canShare({ files: [file] })) return;
          button.hidden = false;
          button.addEventListener('click', async () => {
            status.textContent = '';
            try { await navigator.share({ files: [file] }); }
            catch (e) { if (e.name !== 'AbortError') status.textContent = 'No se pudo abrir el menú. Puedes descargar el cartel y subirlo a Instagram.'; }
          });
        } catch { /* La descarga directa sigue disponible. */ }
      }));
    }
    panel.addEventListener('toggle', prepare);
    if (panel.open) prepare();
  });
})();