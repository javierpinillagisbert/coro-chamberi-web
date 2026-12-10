(() => {
  const panel = document.querySelector('.home-event-feed');
  if (!panel) return;
  const list = document.getElementById('home-event-list');
  const template = document.getElementById('home-event-item');
  const feed = new URL('agenda.html', location.href);
  let entries = [];
  let timer;
  const madrid = new Intl.DateTimeFormat('es-ES', { timeZone:'Europe/Madrid', day:'numeric', month:'short', hour:'2-digit', minute:'2-digit' });
  function detailsLink(card) {
    const fallback = feed.pathname + (card.id ? '#' + encodeURIComponent(card.id) : '#proximos-conciertos');
    const page = card.dataset.eventPage;
    return page && /^[a-z0-9][a-z0-9-]*\.html$/i.test(page) ? new URL(page, feed).pathname : fallback;
  }
  function render() {
    clearTimeout(timer);
    const now = Date.now();
    const active = entries.filter(event => event.end > now);
    const cards = active.slice(0, 2).map(event => {
      const row = template.content.cloneNode(true);
      const parts = Object.fromEntries(madrid.formatToParts(event.start).map(x => [x.type, x.value]));
      row.querySelector('[data-home-day]').textContent = parts.day;
      row.querySelector('[data-home-month]').textContent = parts.month.replace('.', '');
      row.querySelector('[data-home-title]').textContent = event.title;
      const time = row.querySelector('[data-home-time]');
      time.dateTime = event.datetime;
      time.textContent = madrid.format(event.start);
      row.querySelector('[data-home-venue]').textContent = event.venue ? ' · ' + event.venue : '';
      const link = row.querySelector('[data-home-link]');
      link.href = event.url;
      link.setAttribute('aria-label', 'Ver concierto: ' + event.title);
      return row;
    });
    list.replaceChildren(...cards);
    panel.hidden = !cards.length;
    if (active.length) timer = setTimeout(render, Math.min(2147483647, Math.min(...active.map(event => event.end)) - now));
  }
  fetch(feed.href, { credentials:'omit', cache:'no-cache' })
    .then(res => { if (!res.ok) throw Error('Agenda no disponible'); return res.text(); })
    .then(html => {
      const source = document.createElement('template');
      source.innerHTML = html;
      entries = Array.from(source.content.querySelectorAll('#agenda-proximos article[data-archive-after]'), card => {
        const datetime = card.querySelector('time[datetime]')?.getAttribute('datetime');
        return { datetime, start:Date.parse(datetime), end:Date.parse(card.dataset.archiveAfter), title:card.querySelector('h3')?.textContent.trim(), venue:card.dataset.eventVenue || '', url:detailsLink(card) };
      }).filter(event => event.title && Number.isFinite(event.start) && Number.isFinite(event.end) && event.end > event.start).sort((a,b) => a.start-b.start);
      render();
    }).catch(() => { panel.hidden = true; });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && entries.length) render(); });
})();