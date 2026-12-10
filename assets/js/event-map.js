(() => {
  document.querySelectorAll('[data-event-map]').forEach(widget => {
    const button = widget.querySelector('[data-event-map-toggle]');
    const slot = widget.querySelector('[data-event-map-frame]');
    if (!button || !slot) return;
    let url;
    try {
      url = new URL(widget.dataset.eventMap);
    } catch {
      return;
    }
    if (url.origin !== 'https://www.google.com' || url.pathname !== '/maps' ||
        url.searchParams.get('output') !== 'embed') return;

    button.addEventListener('click', () => {
      const shown = button.getAttribute('aria-expanded') === 'true';
      if (shown) {
        slot.replaceChildren();
      } else {
        const iframe = document.createElement('iframe');
        iframe.title = widget.dataset.eventMapTitle || 'Ubicación del concierto en Google Maps';
        iframe.referrerPolicy = 'no-referrer';
        iframe.src = url.href;
        slot.replaceChildren(iframe);
      }
      button.setAttribute('aria-expanded', String(!shown));
      button.textContent = shown ? 'Cargar Google Maps' : 'Ocultar Google Maps';
    });
    button.hidden = false;
  });
})();
