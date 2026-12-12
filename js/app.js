import { REPO } from './config.js';
import { $, $$, esc, normUrl, normImage, hostLabel, uid, today, LS } from './util.js';
import { createStore } from './store.js';
import { createReservations } from './reservations.js';

const DEMO =
  ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).has('demo');

const DEFAULT_SETTINGS = {
  title: 'Lista de deseos',
  subtitle: 'Ideas de regalo para cualquier ocasión: cumpleaños, Navidad o porque sí.',
  ownerName: '',
  interestsIntro:
    'Cosas que me gustan últimamente. No hace falta algo específico: cualquier cosa de estas categorías me hace feliz.',
  currency: 'MXN',
  locale: 'es-MX',
  firebaseProjectId: '',
  firebaseApiKey: '',
};

const CURRENCIES = ['MXN', 'USD', 'EUR', 'COP', 'ARS', 'CLP', 'PEN', 'GBP', 'CAD'];

const ICONS = {
  grip: '<circle cx="9" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="19" r="1"/>',
  pencil: '<path d="M21.17 6.81a1 1 0 0 0-3.99-3.99L3.84 16.17a2 2 0 0 0-.5.83l-1.32 4.35a.5.5 0 0 0 .62.62l4.35-1.32a2 2 0 0 0 .83-.5z"/><path d="m15 5 4 4"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  undo: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.59 13.51 6.83 3.98"/><path d="m15.41 6.51-6.82 3.98"/>',
  eye: '<path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0"/><circle cx="12" cy="12" r="3"/>',
  sliders: '<path d="M20 7h-9"/><path d="M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  ext: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>',
  sort: '<path d="m21 16-4 4-4-4"/><path d="M17 20V4"/><path d="m3 8 4-4 4 4"/><path d="M7 4v16"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  image: '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21"/>',
  chat: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
};
const ic = (name) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg>`;

const state = {
  data: { settings: { ...DEFAULT_SETTINGS }, items: [], interests: [] },
  sha: null,
  tab: LS.get('tab', 'wishlist'),
  sort: LS.get('sort', { key: 'priority', dir: 'asc' }),
  hideReserved: LS.get('hideReserved', false),
  viewer: LS.get('viewer', null), // 'guest' | 'owner' | null (not chosen yet)
  owner: false, // true when signed in with a GitHub token (editor mode)
  reservations: new Map(), // only filled in guest mode
  mine: new Set(LS.get('mine', [])), // reservations made from this device
  status: { kind: 'idle' },
  archivedOpen: false,
};

const store = createStore({ repo: REPO, demo: DEMO });
let reservations = null;

/* ------------------------------------------------------------------ helpers */

const S = () => state.data.settings;
const ownerName = () => (S().ownerName || '').trim();
const ownerRef = () => ownerName() || 'el dueño de la lista';
const isGuest = () => !state.owner && state.viewer === 'guest' && !!reservations;
const hasPrice = (i) => typeof i.price === 'number' && Number.isFinite(i.price);
const canDragItems = () => state.owner && state.sort.key === 'priority' && state.sort.dir === 'asc';
const findItem = (id) => state.data.items.find((i) => i.id === id);
const findInterest = (id) => state.data.interests.find((i) => i.id === id);

function normalize(d) {
  d = d && typeof d === 'object' ? d : {};
  d.settings = { ...DEFAULT_SETTINGS, ...(d.settings || {}) };
  d.items = Array.isArray(d.items) ? d.items.filter((x) => x && x.id) : [];
  d.interests = Array.isArray(d.interests) ? d.interests.filter((x) => x && x.id) : [];
  for (const x of [...d.items, ...d.interests]) {
    x.links = Array.isArray(x.links) ? x.links.filter((l) => l && l.url) : [];
    if (x.price === '' || x.price === undefined) x.price = null;
  }
  return d;
}

function activeItems() {
  return state.data.items.filter((i) => !i.archived).map((it, idx) => ({ ...it, rank: idx + 1 }));
}

function fmtPrice(n) {
  try {
    return new Intl.NumberFormat(S().locale || 'es-MX', {
      style: 'currency',
      currency: S().currency || 'MXN',
      maximumFractionDigits: Number.isInteger(n) ? 0 : 2,
    }).format(n);
  } catch {
    return '$' + n;
  }
}

function isNew(it) {
  if (!it.createdAt) return false;
  const days = (Date.now() - new Date(it.createdAt + 'T12:00:00').getTime()) / 864e5;
  return days >= 0 && days <= 21;
}

function rawUrl(path) {
  return /^(https?:|data:)/.test(path)
    ? ''
    : `https://raw.githubusercontent.com/${REPO.owner}/${REPO.name}/${REPO.branch}/${path}`;
}

function imgHtml(src, ph) {
  const s = normImage(src);
  if (!s) return `<div class="ph" aria-hidden="true">${esc(ph)}</div>`;
  return `<img src="${esc(s)}" data-raw="${esc(rawUrl(s))}" data-ph="${esc(ph)}" alt="" loading="lazy">`;
}

function linksHtml(links) {
  const ok = (links || []).map((l) => ({ url: normUrl(l.url), label: l.label })).filter((l) => l.url);
  if (!ok.length) return '';
  return `<div class="chips">${ok
    .map(
      (l) =>
        `<a class="chip" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(
          (l.label || '').trim() || hostLabel(l.url),
        )}${ic('ext')}</a>`,
    )
    .join('')}</div>`;
}

function fmtDate(iso) {
  try {
    return new Date(iso).toLocaleDateString(S().locale || 'es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return '';
  }
}

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 3400);
}

/* ------------------------------------------------------------------ dialogs */

const dlg = $('#dlg');
const dlgConfirm = $('#dlg-confirm');

function openDialog(html, { locked = false, dismissable = false, onClose } = {}) {
  if (dlg.open) {
    const prev = dlg._onClose;
    dlg._onClose = null;
    dlg.close();
    if (prev) prev();
  }
  dlg.innerHTML = html;
  dlg.dataset.locked = locked ? '1' : '';
  dlg.dataset.dismissable = dismissable ? '1' : '';
  dlg._onClose = onClose;
  dlg.showModal();
  const first = dlg.querySelector('[autofocus]');
  if (first) first.focus();
  return dlg;
}

dlg.addEventListener('cancel', (e) => {
  if (dlg.dataset.locked) e.preventDefault();
});
// The close event fires a moment after close(); by then a new dialog may already be open.
dlg.addEventListener('close', () => {
  if (dlg.open) return;
  const fn = dlg._onClose;
  dlg._onClose = null;
  if (fn) fn();
});
dlg.addEventListener('click', (e) => {
  if (e.target === dlg && dlg.dataset.dismissable) dlg.close();
  if (e.target.closest('[data-close]')) dlg.close();
});

function confirmBox({ title, body, ok = 'Aceptar', cancel = 'Cancelar', danger = false }) {
  return new Promise((resolve) => {
    dlgConfirm.innerHTML = `
      <form method="dialog" class="form confirm">
        <h2>${esc(title)}</h2>
        ${body ? `<p>${body}</p>` : ''}
        <footer>
          <button class="btn ghost" value="no">${esc(cancel)}</button>
          <button class="btn ${danger ? 'danger' : 'primary'}" value="yes" autofocus>${esc(ok)}</button>
        </footer>
      </form>`;
    dlgConfirm.returnValue = '';
    dlgConfirm.showModal();
    dlgConfirm.addEventListener('close', () => resolve(dlgConfirm.returnValue === 'yes'), { once: true });
  });
}

/* ------------------------------------------------------------------ render */

function renderAll() {
  const s = S();
  document.title = s.title || 'Lista de deseos';
  $('#title').textContent = s.title || 'Lista de deseos';
  $('#subtitle').textContent = s.subtitle || '';
  $('#subtitle').hidden = !s.subtitle;
  $('#interests-intro').textContent = s.interestsIntro || '';
  $('#interests-intro').hidden = !s.interestsIntro;
  renderTabs();
  renderOwnerBar();
  renderWishlist();
  renderInterests();
  renderFooter();
  $('#fab').hidden = !state.owner;
  $('#fab').setAttribute('aria-label', state.tab === 'wishlist' ? 'Agregar artículo' : 'Agregar interés');
  $('#demo-flag').hidden = !DEMO;
}

function renderTabs() {
  for (const b of $$('[data-tab]')) b.setAttribute('aria-selected', String(b.dataset.tab === state.tab));
  $('#panel-wishlist').hidden = state.tab !== 'wishlist';
  $('#panel-interests').hidden = state.tab !== 'interests';
  $('#count-wishlist').textContent = activeItems().length || '';
  $('#count-interests').textContent = state.data.interests.length || '';
}

function renderOwnerBar() {
  const bar = $('#ownerbar');
  bar.hidden = !state.owner;
  if (!state.owner) return;
  bar.innerHTML = `
    <div class="ownerbar-inner">
      <span class="ob-title">${ic('pencil')} Modo editor</span>
      <span id="save-status" class="status" role="status">${statusHtml()}</span>
      <span class="spacer"></span>
      ${reservations ? `<button class="ob-btn" data-action="reveal">${ic('eye')}<span>Ver separados</span></button>` : ''}
      <button class="ob-btn" data-action="settings">${ic('sliders')}<span>Ajustes</span></button>
      <button class="ob-btn" data-action="logout">${ic('logout')}<span>Salir</span></button>
    </div>`;
}

function statusHtml() {
  const { kind, err } = state.status;
  if (kind === 'pending') return '<span class="dot"></span> Cambios sin guardar…';
  if (kind === 'saving') return '<span class="spin"></span> Guardando…';
  if (kind === 'saved')
    return `${ic('check')} Guardado${DEMO ? ' (demo local)' : ' · visible para todos en ~1 min'}`;
  if (kind === 'error')
    return `⚠️ No se guardó: ${esc(err)} <button class="link light" data-action="retry-save">Reintentar</button>`;
  return '';
}

function setStatus(kind, err) {
  state.status = { kind, err };
  const el = $('#save-status');
  if (el) el.innerHTML = statusHtml();
}

function sortLabel() {
  const { key, dir } = state.sort;
  if (key === 'price') return dir === 'asc' ? 'Menor a mayor' : 'Mayor a menor';
  return dir === 'asc' ? 'Más deseado primero' : 'Menos deseado primero';
}

function renderWishlist() {
  const guest = isGuest();
  let list = activeItems();
  const total = list.length;
  const reservedCount = guest ? list.filter((i) => state.reservations.has(i.id)).length : 0;

  if (state.sort.key === 'price') {
    const withP = list.filter(hasPrice).sort((a, b) => a.price - b.price);
    if (state.sort.dir === 'desc') withP.reverse();
    list = [...withP, ...list.filter((i) => !hasPrice(i))];
  } else if (state.sort.dir === 'desc') {
    list.reverse();
  }
  if (guest && state.hideReserved) list = list.filter((i) => !state.reservations.has(i.id));

  $('#toolbar').innerHTML = `
    <div class="seg" role="group" aria-label="Ordenar por">
      <button data-action="sort" data-key="priority" aria-pressed="${state.sort.key === 'priority'}">Prioridad</button>
      <button data-action="sort" data-key="price" aria-pressed="${state.sort.key === 'price'}">Precio</button>
    </div>
    <button class="btn ghost sm" data-action="sort-dir" title="Invertir orden">${ic('sort')} ${sortLabel()}</button>
    ${
      guest
        ? `<label class="check"><input type="checkbox" data-action="hide-reserved" ${
            state.hideReserved ? 'checked' : ''
          }> Ocultar separados</label>`
        : ''
    }
    <span class="meta">${total} ${total === 1 ? 'artículo' : 'artículos'}${
      guest && total ? ` · ${reservedCount} ${reservedCount === 1 ? 'separado' : 'separados'}` : ''
    }</span>`;

  $('#mode-note').innerHTML = modeNoteHtml();

  const grid = $('#items');
  grid.innerHTML = list.length ? list.map(itemCard).join('') : emptyWishlistHtml(total);
  initSortable(grid, 'item');
  renderArchived();
}

function modeNoteHtml() {
  if (state.owner) {
    const tips = [];
    if (!reservations)
      tips.push(
        `<div class="note warn">${ic('gift')}<span>Falta conectar Firebase para que los invitados puedan separar regalos. <button class="link" data-action="settings">Abrir ajustes</button></span></div>`,
      );
    if (state.data.items.some((i) => !i.archived))
      tips.push(
        canDragItems()
          ? `<div class="note">${ic('grip')}<span>Arrastra el ícono ⠿ de cada tarjeta para cambiar la prioridad. Los regalos separados están ocultos para ti.</span></div>`
          : `<div class="note">${ic('sort')}<span>Para reordenar arrastrando, elige <button class="link" data-action="sort-default">Prioridad · Más deseado primero</button>.</span></div>`,
      );
    return tips.join('');
  }
  if (isGuest())
    return `<div class="note">${ic('gift')}<span><strong>Modo invitado.</strong> Ves qué regalos ya están separados. Toca «Lo regalo yo» para separar uno; ${esc(
      ownerRef(),
    )} no lo verá.</span></div>`;
  if (reservations && state.viewer === 'owner')
    return `<div class="note muted">${ic('lock')}<span>Los regalos separados están ocultos en este dispositivo.</span></div>`;
  return '';
}

function emptyWishlistHtml(total) {
  if (total && state.hideReserved) return `<div class="empty">🎉 Todo lo de la lista ya está separado.</div>`;
  if (state.owner)
    return `<div class="empty"><p>Tu lista está vacía.</p><button class="btn primary" data-action="add">${ic(
      'plus',
    )} Agregar el primer artículo</button></div>`;
  return `<div class="empty"><p>Todavía no hay artículos aquí.</p><p>Mira la pestaña <button class="link" data-tab="interests">Intereses</button> para ideas.</p></div>`;
}

function itemCard(it) {
  const guest = isGuest();
  const r = guest ? state.reservations.get(it.id) : null;
  const firstLink = it.links.map((l) => normUrl(l.url)).find(Boolean);
  const title = firstLink
    ? `<a href="${esc(firstLink)}" target="_blank" rel="noopener noreferrer">${esc(it.title)}</a>`
    : esc(it.title);
  return `
    <article class="card${r ? ' is-reserved' : ''}" data-id="${esc(it.id)}">
      <div class="media">
        ${imgHtml(it.image, '🎁')}
        <span class="rank" title="Prioridad ${it.rank}">#${it.rank}</span>
        ${isNew(it) ? '<span class="badge-new">Nuevo</span>' : ''}
        ${state.owner ? ownerTools('item', it.id, canDragItems()) : ''}
      </div>
      <div class="body">
        <h3>${title}</h3>
        ${hasPrice(it) ? `<div class="price">${fmtPrice(it.price)}</div>` : ''}
        ${it.comment ? `<p class="comment">${ic('chat')}<span>${esc(it.comment)}</span></p>` : ''}
        ${linksHtml(it.links)}
      </div>
      ${guest ? reserveFoot(it, r) : ''}
    </article>`;
}

function reserveFoot(it, r) {
  const id = esc(it.id);
  if (!r)
    return `<div class="foot"><button class="btn primary block" data-action="reserve" data-id="${id}">${ic(
      'gift',
    )} Lo regalo yo</button></div>`;
  const mine = state.mine.has(it.id);
  const who = mine ? 'por ti' : r.by ? `por ${esc(r.by)}` : '';
  return `<div class="foot reserved">
      <span class="pill-ok">${ic('check')} Separado ${who}</span>
      <button class="link" data-action="release" data-id="${id}">Quitar</button>
    </div>`;
}

function ownerTools(kind, id, canDrag) {
  const eid = esc(id);
  return `<div class="tools">
      ${
        canDrag
          ? `<button type="button" class="tool drag-handle" title="Arrastra para cambiar la prioridad" aria-label="Arrastrar">${ic(
              'grip',
            )}</button>`
          : '<span></span>'
      }
      <span class="tools-r">
        <button type="button" class="tool" data-action="edit-${kind}" data-id="${eid}" title="Editar" aria-label="Editar">${ic(
          'pencil',
        )}</button>
        ${
          kind === 'item'
            ? `<button type="button" class="tool" data-action="archive-item" data-id="${eid}" title="Ya lo tengo: quitar de la lista" aria-label="Ya lo tengo">${ic(
                'check',
              )}</button>`
            : ''
        }
        <button type="button" class="tool danger" data-action="delete-${kind}" data-id="${eid}" title="Eliminar" aria-label="Eliminar">${ic(
          'trash',
        )}</button>
      </span>
    </div>`;
}

function renderArchived() {
  const box = $('#archived');
  const arch = state.data.items.filter((i) => i.archived);
  box.hidden = !state.owner || !arch.length;
  if (box.hidden) return;
  box.open = state.archivedOpen;
  $('#archived-count').textContent = arch.length;
  $('#archived-list').innerHTML = arch
    .map(
      (i) => `
      <div class="arow">
        <div class="arow-main"><strong>${esc(i.title)}</strong>${
          i.archivedAt ? `<small>Archivado el ${esc(i.archivedAt)}</small>` : ''
        }</div>
        <button class="btn ghost sm" data-action="restore-item" data-id="${esc(i.id)}">${ic('undo')} Volver a la lista</button>
        <button class="tool danger" data-action="delete-item" data-id="${esc(i.id)}" title="Eliminar" aria-label="Eliminar">${ic(
          'trash',
        )}</button>
      </div>`,
    )
    .join('');
}

function renderInterests() {
  const grid = $('#interests');
  const list = state.data.interests;
  grid.innerHTML = list.length
    ? list.map(interestCard).join('')
    : `<div class="empty"><p>Todavía no hay intereses.</p>${
        state.owner ? `<button class="btn primary" data-action="add">${ic('plus')} Agregar un interés</button>` : ''
      }</div>`;
  initSortable(grid, 'interest');
}

function interestCard(x) {
  const emoji = (x.emoji || '').trim();
  return `
    <article class="card interest" data-id="${esc(x.id)}">
      <div class="media wide">
        ${imgHtml(x.image, emoji || '✨')}
        ${state.owner ? ownerTools('interest', x.id, true) : ''}
      </div>
      <div class="body">
        <h3>${emoji && normImage(x.image) ? `<span class="emoji">${esc(emoji)}</span> ` : ''}${esc(x.title)}</h3>
        ${x.description ? `<p class="desc">${esc(x.description)}</p>` : ''}
        ${linksHtml(x.links)}
      </div>
    </article>`;
}

function renderFooter() {
  const el = $('#mode-switch');
  if (state.owner || !reservations) {
    el.innerHTML = '';
    return;
  }
  if (state.viewer === 'guest')
    el.innerHTML = `Estás en modo invitado. <button class="link" data-action="mode-owner">Soy ${esc(
      ownerRef(),
    )}</button> ·`;
  else if (state.viewer === 'owner')
    el.innerHTML = `Separados ocultos. <button class="link" data-action="mode-guest">Soy invitado</button> ·`;
  else el.innerHTML = `<button class="link" data-action="welcome">Elegir modo</button> ·`;
}

/* ------------------------------------------------------------------ drag & drop */

function initSortable(el, kind) {
  if (el._sortable) {
    el._sortable.destroy();
    el._sortable = null;
  }
  if (!state.owner || !window.Sortable) return;
  if (kind === 'item' && !canDragItems()) return;
  el._sortable = window.Sortable.create(el, {
    handle: '.drag-handle',
    draggable: '.card',
    animation: 160,
    ghostClass: 'sortable-ghost',
    chosenClass: 'sortable-chosen',
    onEnd(e) {
      if (e.oldIndex === e.newIndex) return;
      const ids = $$(':scope > .card', el).map((c) => c.dataset.id);
      reorder(kind, ids);
    },
  });
}

function reorder(kind, ids) {
  const key = kind === 'item' ? 'items' : 'interests';
  mutate(
    (d) => {
      const byId = new Map(d[key].map((x) => [x.id, x]));
      const moved = ids.map((id) => byId.get(id)).filter(Boolean);
      const rest = d[key].filter((x) => !ids.includes(x.id));
      d[key] = [...moved, ...rest];
    },
    kind === 'item' ? 'Cambiar prioridades' : 'Reordenar intereses',
    { debounce: true },
  );
}

/** Puts an item at 1-based position `pos` among the active (not archived) items. */
function placeActive(items, item, pos) {
  const without = items.filter((i) => i.id !== item.id);
  const active = without.filter((i) => !i.archived);
  const target = Math.max(0, Math.min(active.length, (pos || active.length + 1) - 1));
  const anchor = active[target];
  const idx = anchor
    ? without.indexOf(anchor)
    : active.length
      ? without.indexOf(active[active.length - 1]) + 1
      : 0;
  without.splice(idx, 0, item);
  return without;
}

/* ------------------------------------------------------------------ saving */

let pendingOps = [];
let failedOps = [];
let pendingTimer = null;
let saveChain = Promise.resolve();
let saving = false;

/**
 * Applies a change locally at once, then commits it to the repo.
 * `fn` must be safe to run again on a fresh copy (used when someone else saved first).
 */
function mutate(fn, message, { debounce = false } = {}) {
  fn(state.data);
  renderAll();
  pendingOps.push({ fn, message });
  setStatus('pending');
  clearTimeout(pendingTimer);
  pendingTimer = setTimeout(flush, debounce ? 1500 : 0);
}

function flush() {
  clearTimeout(pendingTimer);
  const ops = pendingOps.splice(0);
  if (!ops.length) return saveChain;
  saveChain = saveChain.then(() => persist(ops));
  return saveChain;
}

function commitMessage(ops) {
  const msgs = [...new Set(ops.map((o) => o.message))];
  return msgs.length === 1 ? msgs[0] : `${msgs[0]} (+${msgs.length - 1} cambios)`;
}

async function persist(ops) {
  saving = true;
  setStatus('saving');
  const message = commitMessage(ops);
  try {
    try {
      state.sha = await store.saveData(state.data, state.sha, message);
    } catch (e) {
      if (e.status !== 409 && e.status !== 422) throw e;
      // The file changed elsewhere (another device, or Claude). Re-apply our changes on top.
      const fresh = await store.loadOwner();
      const data = normalize(fresh.data);
      for (const o of [...ops, ...pendingOps]) o.fn(data);
      state.data = data;
      state.sha = await store.saveData(state.data, fresh.sha, message);
      renderAll();
    }
    failedOps = [];
    setStatus(pendingOps.length ? 'pending' : 'saved');
  } catch (e) {
    failedOps = [...failedOps, ...ops];
    setStatus('error', ghErrorText(e));
  } finally {
    saving = false;
  }
}

function retrySave() {
  pendingOps = [...failedOps, ...pendingOps];
  failedOps = [];
  flush();
}

function ghErrorText(e) {
  if (!navigator.onLine) return 'sin conexión';
  if (e.status === 401) return 'el token no es válido o ya expiró';
  if (e.status === 403) return 'el token no tiene permiso de escritura (Contents: Read and write)';
  if (e.status === 404) return 'no se encontró el repositorio o el token no tiene acceso';
  return e.message || 'error desconocido';
}

window.addEventListener('beforeunload', (e) => {
  if (pendingOps.length || saving || failedOps.length) {
    flush();
    e.preventDefault();
  }
});

async function cleanupImage(path) {
  if (!path || !/^images\//.test(path) || store.demo) return;
  const used = [...state.data.items, ...state.data.interests].some((x) => x.image === path);
  if (used) return;
  await saveChain;
  try {
    await store.deleteFile(path, `Borrar imagen ${path}`);
  } catch {
    /* not important */
  }
}

/* ------------------------------------------------------------------ guests: reservations */

async function refreshReservations() {
  if (!isGuest()) return;
  try {
    state.reservations = await reservations.list();
    state.resError = null;
  } catch (e) {
    state.resError = e.message;
    toast('No se pudo cargar qué regalos están separados.');
  }
  renderWishlist();
}

function openReserve(id) {
  const it = findItem(id);
  if (!it) return;
  openDialog(
    `<form class="form" id="reserve-form">
      <header><h2>Separar regalo</h2><button type="button" class="icon-btn" data-close aria-label="Cerrar">${ic(
        'x',
      )}</button></header>
      <p>Vas a separar <strong>${esc(it.title)}</strong>. Los demás invitados lo verán como separado para no repetir el regalo. ${esc(
        ownerRef(),
      )} no lo verá.</p>
      <label>Tu nombre (opcional)
        <input name="by" maxlength="60" autocomplete="name" value="${esc(LS.get('myName', ''))}" placeholder="Así los demás saben quién lo tiene">
      </label>
      <footer>
        <button type="button" class="btn ghost" data-close>Cancelar</button>
        <button class="btn primary" type="submit">${ic('gift')} Separar</button>
      </footer>
    </form>`,
    { dismissable: true },
  );
  $('#reserve-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('[type=submit]');
    btn.disabled = true;
    const by = new FormData(e.target).get('by').trim().slice(0, 60);
    LS.set('myName', by);
    try {
      await reservations.reserve(id, by);
      state.mine.add(id);
      LS.set('mine', [...state.mine]);
      toast('¡Listo! Quedó separado a tu nombre.');
    } catch (err) {
      toast(err.code === 'taken' ? 'Alguien acaba de separarlo. 😅' : `No se pudo separar: ${err.message}`);
    }
    dlg.close();
    refreshReservations();
  });
}

async function releaseReservation(id) {
  const it = findItem(id);
  const mine = state.mine.has(id);
  const ok = await confirmBox({
    title: 'Quitar separado',
    body: mine
      ? `¿Ya no vas a regalar <strong>${esc(it?.title)}</strong>? Quedará disponible para los demás.`
      : `Otra persona separó <strong>${esc(
          it?.title,
        )}</strong>. Quítalo solo si sabes que ya no lo va a regalar.`,
    ok: 'Quitar separado',
    danger: !mine,
  });
  if (!ok) return;
  try {
    await reservations.release(id);
    state.mine.delete(id);
    LS.set('mine', [...state.mine]);
    toast('Ya está disponible otra vez.');
  } catch (e) {
    toast(`No se pudo quitar: ${e.message}`);
  }
  refreshReservations();
}

function setViewer(v) {
  state.viewer = v;
  LS.set('viewer', v);
  state.reservations = new Map();
  renderAll();
  if (v === 'guest') refreshReservations();
}

function openWelcome() {
  const who = ownerName();
  openDialog(
    `<div class="welcome">
      <div class="welcome-emoji" aria-hidden="true">🎁</div>
      <h2>¡Hola!</h2>
      <p>Esta es una lista de ideas de regalo${who ? ` para <strong>${esc(who)}</strong>` : ''}. Si vas a regalar algo, puedes <strong>separarlo</strong> para que nadie más lo compre.</p>
      <div class="stack">
        <button class="btn primary block lg" data-choose="guest">${ic('gift')} Voy a regalar algo</button>
        <button class="btn ghost block" data-choose="owner">Soy ${esc(ownerRef())}</button>
      </div>
      <p class="tiny muted">Si eres ${esc(ownerRef())}, elige el segundo botón: así no verás qué te van a regalar. Solo se pregunta una vez en cada dispositivo.</p>
    </div>`,
    { locked: true },
  );
  for (const b of $$('[data-choose]', dlg)) {
    b.addEventListener('click', () => {
      dlg.dataset.locked = '';
      dlg.close();
      setViewer(b.dataset.choose);
    });
  }
}

async function switchToGuest() {
  const ok = await confirmBox({
    title: 'Ver qué está separado',
    body: `Vas a ver qué regalos ya separaron los invitados. Si eres ${esc(
      ownerRef(),
    )}, esto arruina la sorpresa. ¿Continuar?`,
    ok: 'Sí, soy invitado',
    danger: true,
  });
  if (ok) setViewer('guest');
}

/* ------------------------------------------------------------------ owner: sign in */

function openLogin() {
  const repoUrl = `https://github.com/${REPO.owner}/${REPO.name}`;
  openDialog(
    `<form class="form" id="login-form">
      <header><h2>Modo editor</h2><button type="button" class="icon-btn" data-close aria-label="Cerrar">${ic(
        'x',
      )}</button></header>
      ${
        DEMO
          ? '<p class="note">Modo demo: escribe cualquier cosa como token.</p>'
          : `<p>Para editar la lista, pega un token de GitHub que pueda escribir en <a href="${repoUrl}" target="_blank" rel="noopener">${esc(
              REPO.owner,
            )}/${esc(REPO.name)}</a>. Se guarda solo en este dispositivo.</p>
      <details class="howto"><summary>¿Cómo creo el token?</summary>
        <ol>
          <li>Abre <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">GitHub → Fine-grained tokens → Generate new token</a>.</li>
          <li>Nombre: <code>wishlist</code>. Expiration: la más larga que te deje.</li>
          <li>Repository access: <em>Only select repositories</em> → <code>${esc(REPO.name)}</code>.</li>
          <li>Permissions → Repository permissions → <em>Contents</em>: <strong>Read and write</strong>.</li>
          <li>Generate token, cópialo y pégalo aquí.</li>
        </ol>
      </details>`
      }
      <label>Token
        <input name="token" type="password" required autocomplete="off" spellcheck="false" placeholder="github_pat_…" autofocus>
      </label>
      <p class="error" id="login-error" hidden></p>
      <footer>
        <button type="button" class="btn ghost" data-close>Cancelar</button>
        <button class="btn primary" type="submit">Entrar</button>
      </footer>
    </form>`,
  );
  $('#login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('[type=submit]');
    const errEl = $('#login-error');
    const token = new FormData(e.target).get('token').trim();
    btn.disabled = true;
    btn.textContent = 'Verificando…';
    errEl.hidden = true;
    try {
      store.setToken(token);
      const r = await store.loadOwner();
      LS.set('token', token);
      state.owner = true;
      state.viewer = 'owner';
      LS.set('viewer', 'owner');
      state.data = normalize(r.data);
      state.sha = r.sha;
      state.reservations = new Map();
      setupReservations();
      if (location.hash === '#admin') history.replaceState(null, '', location.pathname + location.search);
      dlg.close();
      renderAll();
      toast('Modo editor activado.');
    } catch (err) {
      store.setToken(null);
      errEl.textContent = `No se pudo entrar: ${ghErrorText(err)}.`;
      errEl.hidden = false;
      btn.disabled = false;
      btn.textContent = 'Entrar';
    }
  });
}

async function logout() {
  if (pendingOps.length || saving) await flush();
  LS.del('token');
  location.reload();
}

/* ------------------------------------------------------------------ owner: forms */

function linkRowsHtml(links) {
  const rows = links.length ? links : [{ label: '', url: '' }];
  return rows
    .map(
      (l) => `
      <div class="link-row">
        <input data-l="label" placeholder="Tienda" maxlength="40" value="${esc(l.label || '')}">
        <input data-l="url" inputmode="url" placeholder="https://…" value="${esc(l.url || '')}">
        <button type="button" class="icon-btn" data-del-link aria-label="Quitar enlace">${ic('x')}</button>
      </div>`,
    )
    .join('');
}

function imageFieldHtml(current, ph) {
  return `
    <fieldset>
      <legend>Imagen</legend>
      <div class="img-field">
        <div class="img-preview" data-preview>${imgHtml(current, ph)}</div>
        <div class="img-actions">
          <input name="image" data-image-url inputmode="url" placeholder="Pega la URL de una imagen" value="${esc(current || '')}">
          <div class="row-btns">
            <label class="btn ghost sm file">${ic('image')} Subir foto<input type="file" accept="image/*" data-upload hidden></label>
            <button type="button" class="btn ghost sm" data-clear-image>Quitar</button>
          </div>
        </div>
      </div>
    </fieldset>`;
}

/** Wires the links editor and the image picker inside a form. Returns a getter for the pending upload. */
function wireFormExtras(form, ph) {
  const linksBox = $('[data-links]', form);
  form.addEventListener('click', (e) => {
    if (e.target.closest('[data-add-link]')) {
      linksBox.insertAdjacentHTML('beforeend', linkRowsHtml([{ label: '', url: '' }]));
      linksBox.lastElementChild.querySelector('[data-l=url]').focus();
    }
    const del = e.target.closest('[data-del-link]');
    if (del) {
      del.closest('.link-row').remove();
      if (!linksBox.children.length) linksBox.insertAdjacentHTML('beforeend', linkRowsHtml([]));
    }
    if (e.target.closest('[data-clear-image]')) {
      upload = null;
      urlInput.value = '';
      preview.innerHTML = imgHtml('', ph);
    }
  });

  let upload = null;
  const urlInput = $('[data-image-url]', form);
  const preview = $('[data-preview]', form);
  urlInput.addEventListener('change', () => {
    upload = null;
    preview.innerHTML = imgHtml(urlInput.value, ph);
  });
  $('[data-upload]', form).addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      upload = await resizeImage(file);
      urlInput.value = '';
      urlInput.placeholder = 'Foto nueva lista para subir ✓';
      preview.innerHTML = `<img src="${upload.dataUrl}" alt="">`;
    } catch {
      toast('No se pudo leer esa imagen.');
    }
  });
  return () => upload;
}

function readLinks(form) {
  return $$('.link-row', form)
    .map((row) => ({
      label: $('[data-l=label]', row).value.trim(),
      url: normUrl($('[data-l=url]', row).value),
    }))
    .filter((l) => l.url);
}

async function resizeImage(file, max = 1200) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = url;
    });
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * scale);
    c.height = Math.round(img.naturalHeight * scale);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const dataUrl = c.toDataURL('image/jpeg', 0.84);
    return { dataUrl, base64: dataUrl.split(',')[1] };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Resolves the image field: uploads a picked photo first, else uses the typed URL. */
async function resolveImage(form, getUpload, kind, id) {
  const upload = getUpload();
  if (upload) {
    const path = `images/${kind}-${id}-${Date.now().toString(36)}.jpg`;
    return store.uploadImage(path, upload.base64, upload.dataUrl);
  }
  return normImage($('[data-image-url]', form).value);
}

function openItemForm(id) {
  const it = id ? findItem(id) : null;
  const active = state.data.items.filter((i) => !i.archived);
  const pos = it ? (it.archived ? null : active.indexOf(it) + 1) : active.length + 1;
  const maxPos = it ? active.length : active.length + 1;
  openDialog(
    `<form class="form" id="item-form" novalidate>
      <header><h2>${it ? 'Editar artículo' : 'Nuevo artículo'}</h2><button type="button" class="icon-btn" data-close aria-label="Cerrar">${ic(
        'x',
      )}</button></header>
      <label>Nombre
        <input name="title" required maxlength="140" value="${esc(it?.title || '')}" placeholder="Ej. Audífonos inalámbricos con cancelación de ruido" autofocus>
      </label>
      <div class="row">
        <label>Precio aproximado (${esc(S().currency)})
          <input name="price" type="number" min="0" step="any" inputmode="decimal" value="${
            it && hasPrice(it) ? it.price : ''
          }" placeholder="0">
        </label>
        ${
          pos
            ? `<label>Prioridad
          <input name="position" type="number" min="1" max="${maxPos}" step="1" value="${pos}">
          <small>1 = lo que más quieres</small>
        </label>`
            : ''
        }
      </div>
      <fieldset>
        <legend>Dónde comprarlo</legend>
        <div data-links>${linkRowsHtml(it?.links || [])}</div>
        <button type="button" class="btn ghost sm" data-add-link>${ic('plus')} Otro enlace</button>
      </fieldset>
      ${imageFieldHtml(it?.image || '', '🎁')}
      <label>Comentario
        <textarea name="comment" rows="3" maxlength="600" placeholder="Talla, color, modelo, o cualquier detalle útil">${esc(
          it?.comment || '',
        )}</textarea>
      </label>
      <p class="error" id="form-error" hidden></p>
      <footer>
        <button type="button" class="btn ghost" data-close>Cancelar</button>
        <button class="btn primary" type="submit">${it ? 'Guardar cambios' : 'Agregar a la lista'}</button>
      </footer>
    </form>`,
  );
  const form = $('#item-form');
  const getUpload = wireFormExtras(form, '🎁');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const title = String(fd.get('title')).trim();
    if (!title) return showFormError('Escribe un nombre.');
    const priceRaw = String(fd.get('price') ?? '').trim();
    const price = priceRaw === '' ? null : Number(priceRaw);
    if (price !== null && (!Number.isFinite(price) || price < 0)) return showFormError('Revisa el precio.');
    const position = fd.has('position') ? parseInt(fd.get('position'), 10) || 1 : null;
    const itemId = it?.id || uid();
    const btn = form.querySelector('[type=submit]');
    btn.disabled = true;
    btn.textContent = getUpload() ? 'Subiendo foto…' : 'Guardando…';
    let image;
    try {
      image = await resolveImage(form, getUpload, 'item', itemId);
    } catch (err) {
      btn.disabled = false;
      btn.textContent = 'Reintentar';
      return showFormError(`No se pudo subir la foto: ${ghErrorText(err)}.`);
    }
    const fields = { title, price, links: readLinks(form), image, comment: String(fd.get('comment')).trim() };
    const oldImage = it?.image;
    dlg.close();
    if (it) {
      mutate((d) => {
        const x = d.items.find((i) => i.id === itemId);
        if (!x) return;
        Object.assign(x, fields);
        if (position && !x.archived) d.items = placeActive(d.items, x, position);
      }, `Editar: ${title}`);
      if (oldImage && oldImage !== image) cleanupImage(oldImage);
    } else {
      const item = { id: itemId, ...fields, createdAt: today(), archived: false };
      mutate((d) => {
        if (d.items.some((i) => i.id === itemId)) return;
        d.items = placeActive(d.items, { ...item }, position);
      }, `Agregar: ${title}`);
      toast('Agregado a la lista.');
    }
  });
}

function showFormError(msg) {
  const el = $('#form-error');
  if (!el) return toast(msg);
  el.textContent = msg;
  el.hidden = false;
}

function openInterestForm(id) {
  const x = id ? findInterest(id) : null;
  openDialog(
    `<form class="form" id="interest-form" novalidate>
      <header><h2>${x ? 'Editar interés' : 'Nuevo interés'}</h2><button type="button" class="icon-btn" data-close aria-label="Cerrar">${ic(
        'x',
      )}</button></header>
      <div class="row row-emoji">
        <label>Emoji
          <input name="emoji" maxlength="8" value="${esc(x?.emoji || '')}" placeholder="🥄">
        </label>
        <label>Nombre
          <input name="title" required maxlength="100" value="${esc(x?.title || '')}" placeholder="Ej. Utensilios de madera" autofocus>
        </label>
      </div>
      <label>Descripción
        <textarea name="description" rows="3" maxlength="600" placeholder="Qué te gusta de esto, qué estilo, qué evitar…">${esc(
          x?.description || '',
        )}</textarea>
      </label>
      <fieldset>
        <legend>Dónde buscar</legend>
        <div data-links>${linkRowsHtml(x?.links || [])}</div>
        <button type="button" class="btn ghost sm" data-add-link>${ic('plus')} Otra tienda</button>
      </fieldset>
      ${imageFieldHtml(x?.image || '', x?.emoji || '✨')}
      <p class="error" id="form-error" hidden></p>
      <footer>
        <button type="button" class="btn ghost" data-close>Cancelar</button>
        <button class="btn primary" type="submit">${x ? 'Guardar cambios' : 'Agregar interés'}</button>
      </footer>
    </form>`,
  );
  const form = $('#interest-form');
  const getUpload = wireFormExtras(form, x?.emoji || '✨');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const title = String(fd.get('title')).trim();
    if (!title) return showFormError('Escribe un nombre.');
    const intId = x?.id || uid();
    const btn = form.querySelector('[type=submit]');
    btn.disabled = true;
    btn.textContent = getUpload() ? 'Subiendo foto…' : 'Guardando…';
    let image;
    try {
      image = await resolveImage(form, getUpload, 'interest', intId);
    } catch (err) {
      btn.disabled = false;
      btn.textContent = 'Reintentar';
      return showFormError(`No se pudo subir la foto: ${ghErrorText(err)}.`);
    }
    const fields = {
      title,
      emoji: String(fd.get('emoji')).trim(),
      description: String(fd.get('description')).trim(),
      links: readLinks(form),
      image,
    };
    const oldImage = x?.image;
    dlg.close();
    if (x) {
      mutate((d) => {
        const y = d.interests.find((i) => i.id === intId);
        if (y) Object.assign(y, fields);
      }, `Editar interés: ${title}`);
      if (oldImage && oldImage !== image) cleanupImage(oldImage);
    } else {
      mutate((d) => {
        if (!d.interests.some((i) => i.id === intId)) d.interests.push({ id: intId, ...fields });
      }, `Agregar interés: ${title}`);
      toast('Interés agregado.');
    }
  });
}

function openSettings() {
  const s = S();
  const repoUrl = `https://github.com/${REPO.owner}/${REPO.name}`;
  openDialog(
    `<form class="form" id="settings-form">
      <header><h2>Ajustes</h2><button type="button" class="icon-btn" data-close aria-label="Cerrar">${ic(
        'x',
      )}</button></header>
      <label>Título<input name="title" maxlength="80" value="${esc(s.title)}"></label>
      <label>Mensaje de bienvenida<textarea name="subtitle" rows="2" maxlength="300">${esc(s.subtitle)}</textarea></label>
      <div class="row">
        <label>Tu nombre<input name="ownerName" maxlength="40" value="${esc(s.ownerName)}" placeholder="Para el saludo a invitados"></label>
        <label>Moneda
          <select name="currency">${CURRENCIES.map(
            (c) => `<option ${c === s.currency ? 'selected' : ''}>${c}</option>`,
          ).join('')}</select>
        </label>
      </div>
      <label>Texto de la pestaña Intereses<textarea name="interestsIntro" rows="2" maxlength="300">${esc(
        s.interestsIntro,
      )}</textarea></label>
      <fieldset>
        <legend>Firebase (para separar regalos)</legend>
        <p class="tiny muted">Los regalos separados se guardan en Firebase, fuera de GitHub, para que no los veas por accidente. La guía está en el README del repositorio.</p>
        <div class="row">
          <label>Project ID<input name="firebaseProjectId" maxlength="60" spellcheck="false" value="${esc(
            s.firebaseProjectId,
          )}" placeholder="mi-wishlist-1234"></label>
          <label>Web API key (opcional)<input name="firebaseApiKey" maxlength="80" spellcheck="false" value="${esc(
            s.firebaseApiKey,
          )}" placeholder="AIza…"></label>
        </div>
        <div class="row-btns"><button type="button" class="btn ghost sm" data-test-firebase>Probar conexión</button><span class="tiny" data-test-result></span></div>
      </fieldset>
      <p class="tiny muted">Datos en <a href="${repoUrl}/blob/${REPO.branch}/${REPO.dataPath}" target="_blank" rel="noopener">${esc(
        REPO.dataPath,
      )}</a> · <a href="${repoUrl}/commits/${REPO.branch}/${REPO.dataPath}" target="_blank" rel="noopener">historial de cambios</a></p>
      <footer>
        <button type="button" class="btn ghost" data-close>Cancelar</button>
        <button class="btn primary" type="submit">Guardar</button>
      </footer>
    </form>`,
  );
  const form = $('#settings-form');
  $('[data-test-firebase]', form).addEventListener('click', async () => {
    const out = $('[data-test-result]', form);
    const fd = new FormData(form);
    const r = createReservations({
      projectId: String(fd.get('firebaseProjectId')).trim(),
      apiKey: String(fd.get('firebaseApiKey')).trim(),
      demo: DEMO,
    });
    if (!r) {
      out.textContent = 'Escribe el Project ID.';
      return;
    }
    out.textContent = 'Probando…';
    try {
      await r.ping();
      out.textContent = '✓ Conexión correcta';
    } catch (e) {
      out.textContent =
        e.status === 403
          ? '✗ Permiso denegado: revisa que publicaste las reglas de Firestore.'
          : e.status === 404
            ? '✗ No existe la base de datos: crea Firestore en el proyecto.'
            : `✗ ${e.message}`;
    }
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const next = {};
    for (const k of ['title', 'subtitle', 'ownerName', 'currency', 'interestsIntro', 'firebaseProjectId', 'firebaseApiKey'])
      next[k] = String(fd.get(k) ?? '').trim();
    dlg.close();
    mutate((d) => Object.assign(d.settings, next), 'Cambiar ajustes');
    setupReservations();
    renderAll();
  });
}

/* ------------------------------------------------------------------ owner: CRUD actions */

async function archiveItem(id) {
  const it = findItem(id);
  if (!it) return;
  mutate((d) => {
    const x = d.items.find((i) => i.id === id);
    if (x) {
      x.archived = true;
      x.archivedAt = today();
    }
  }, `Ya lo tengo: ${it.title}`);
  toast('Quitado de la lista. Está en «Recibidos / archivados».');
}

function restoreItem(id) {
  const it = findItem(id);
  if (!it) return;
  mutate((d) => {
    const x = d.items.find((i) => i.id === id);
    if (!x) return;
    x.archived = false;
    delete x.archivedAt;
    d.items = placeActive(d.items, x, null);
  }, `Volver a la lista: ${it.title}`);
}

async function deleteItem(id) {
  const it = findItem(id);
  if (!it) return;
  const ok = await confirmBox({
    title: 'Eliminar artículo',
    body: `¿Eliminar <strong>${esc(it.title)}</strong> para siempre?${
      it.archived ? '' : ' Si ya lo recibiste, mejor usa «Ya lo tengo» (✓) para guardarlo en archivados.'
    }`,
    ok: 'Eliminar',
    danger: true,
  });
  if (!ok) return;
  mutate((d) => {
    d.items = d.items.filter((i) => i.id !== id);
  }, `Eliminar: ${it.title}`);
  cleanupImage(it.image);
  // Clear a possible "separado" mark without reading it, so nothing is revealed.
  if (reservations) reservations.release(id).catch(() => {});
}

async function deleteInterest(id) {
  const x = findInterest(id);
  if (!x) return;
  const ok = await confirmBox({
    title: 'Eliminar interés',
    body: `¿Eliminar <strong>${esc(x.title)}</strong>?`,
    ok: 'Eliminar',
    danger: true,
  });
  if (!ok) return;
  mutate((d) => {
    d.interests = d.interests.filter((i) => i.id !== id);
  }, `Eliminar interés: ${x.title}`);
  cleanupImage(x.image);
}

/* ------------------------------------------------------------------ owner: reveal reservations on purpose */

function openReveal() {
  openDialog(
    `<form class="form" id="reveal-form">
      <header><h2>¿Ver regalos separados?</h2><button type="button" class="icon-btn" data-close aria-label="Cerrar">${ic(
        'x',
      )}</button></header>
      <p>Esto te muestra <strong>qué regalos ya te separaron</strong> y quién. Úsalo solo para corregir un error, por ejemplo un regalo que se quedó separado y ya nadie va a comprar.</p>
      <label>Escribe <strong>VER</strong> para continuar
        <input name="confirm" autocomplete="off" autocapitalize="characters" spellcheck="false" autofocus>
      </label>
      <footer>
        <button type="button" class="btn ghost" data-close>Mejor no</button>
        <button class="btn danger" type="submit" disabled>Mostrar separados</button>
      </footer>
    </form>`,
    { dismissable: true },
  );
  const form = $('#reveal-form');
  const btn = form.querySelector('[type=submit]');
  const input = form.elements.confirm;
  input.addEventListener('input', () => {
    btn.disabled = input.value.trim().toUpperCase() !== 'VER';
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!btn.disabled) showRevealed();
  });
}

async function showRevealed() {
  dlg.innerHTML = `<div class="form">
      <header><h2>Regalos separados</h2><button type="button" class="icon-btn" data-close aria-label="Cerrar">${ic(
        'x',
      )}</button></header>
      <div id="reveal-body"><p class="muted">Cargando…</p></div>
      <footer><button type="button" class="btn primary" data-close>Cerrar</button></footer>
    </div>`;
  const body = $('#reveal-body');
  let map;
  try {
    map = await reservations.list();
  } catch (e) {
    body.innerHTML = `<p class="error">No se pudo leer: ${esc(e.message)}</p>`;
    return;
  }
  if (!map.size) {
    body.innerHTML = '<p>No hay ningún regalo separado.</p>';
    return;
  }
  const rows = [...map.entries()].map(([id, r]) => {
    const it = findItem(id);
    const name = it ? esc(it.title) : '<em>Artículo eliminado</em>';
    const tag = it?.archived ? ' <span class="tag">archivado</span>' : '';
    return `<div class="arow" data-rid="${esc(id)}">
        <div class="arow-main"><strong>${name}${tag}</strong><small>${r.by ? `por ${esc(r.by)}` : 'sin nombre'} · ${esc(
          fmtDate(r.at),
        )}</small></div>
        <button type="button" class="btn ghost sm" data-unreserve="${esc(id)}">Quitar separado</button>
      </div>`;
  });
  body.innerHTML = `<p class="tiny muted">${map.size} ${map.size === 1 ? 'regalo separado' : 'regalos separados'}. Al cerrar esta ventana se vuelven a ocultar.</p>${rows.join(
    '',
  )}`;
  body.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-unreserve]');
    if (!b) return;
    const id = b.dataset.unreserve;
    const ok = await confirmBox({
      title: 'Quitar separado',
      body: 'El regalo volverá a aparecer como disponible para los invitados.',
      ok: 'Quitar',
      danger: true,
    });
    if (!ok) return;
    b.disabled = true;
    try {
      await reservations.release(id);
      b.closest('.arow').remove();
      toast('Separado quitado.');
    } catch (err) {
      b.disabled = false;
      toast(`No se pudo quitar: ${err.message}`);
    }
  });
}

/* ------------------------------------------------------------------ misc actions */

async function share() {
  const url = location.origin + location.pathname;
  const title = S().title;
  if (navigator.share) {
    try {
      await navigator.share({ title, text: S().subtitle, url });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    toast('Enlace copiado.');
  } catch {
    window.prompt('Copia este enlace:', url);
  }
}

function setupReservations() {
  reservations = createReservations({
    projectId: (S().firebaseProjectId || '').trim(),
    apiKey: (S().firebaseApiKey || '').trim(),
    demo: DEMO,
  });
}

function setTab(tab) {
  state.tab = tab;
  LS.set('tab', tab);
  renderAll();
  window.scrollTo({ top: Math.min(window.scrollY, $('#tabs').offsetTop - 12), behavior: 'smooth' });
}

const ACTIONS = {
  share,
  welcome: openWelcome,
  login: openLogin,
  logout,
  settings: openSettings,
  reveal: openReveal,
  'retry-save': retrySave,
  'mode-guest': switchToGuest,
  'mode-owner': () => setViewer('owner'),
  add: () => (state.tab === 'wishlist' ? openItemForm() : openInterestForm()),
  'edit-item': (id) => openItemForm(id),
  'edit-interest': (id) => openInterestForm(id),
  'archive-item': archiveItem,
  'restore-item': restoreItem,
  'delete-item': deleteItem,
  'delete-interest': deleteInterest,
  reserve: openReserve,
  release: releaseReservation,
  sort(_id, el) {
    const key = el.dataset.key;
    state.sort = state.sort.key === key ? state.sort : { key, dir: 'asc' };
    LS.set('sort', state.sort);
    renderWishlist();
  },
  'sort-dir'() {
    state.sort = { ...state.sort, dir: state.sort.dir === 'asc' ? 'desc' : 'asc' };
    LS.set('sort', state.sort);
    renderWishlist();
  },
  'sort-default'() {
    state.sort = { key: 'priority', dir: 'asc' };
    LS.set('sort', state.sort);
    renderWishlist();
  },
};

function bindEvents() {
  document.addEventListener('click', (e) => {
    const tabBtn = e.target.closest('[data-tab]');
    if (tabBtn && !dlg.contains(tabBtn)) {
      e.preventDefault();
      setTab(tabBtn.dataset.tab);
      return;
    }
    const el = e.target.closest('[data-action]');
    if (!el || el.tagName === 'INPUT') return;
    const fn = ACTIONS[el.dataset.action];
    if (!fn) return;
    e.preventDefault();
    fn(el.dataset.id, el);
  });
  document.addEventListener('change', (e) => {
    if (e.target.matches('[data-action="hide-reserved"]')) {
      state.hideReserved = e.target.checked;
      LS.set('hideReserved', state.hideReserved);
      renderWishlist();
    }
  });
  $('#archived').addEventListener('toggle', (e) => {
    state.archivedOpen = e.target.open;
  });
  // Broken image: try the raw GitHub copy (new uploads appear there first), then show a placeholder.
  document.addEventListener(
    'error',
    (e) => {
      const img = e.target;
      if (!(img instanceof HTMLImageElement)) return;
      if (img.dataset.raw && !img.dataset.triedRaw) {
        img.dataset.triedRaw = '1';
        img.src = img.dataset.raw;
        return;
      }
      const ph = document.createElement('div');
      ph.className = 'ph';
      ph.textContent = img.dataset.ph || '🎁';
      img.replaceWith(ph);
    },
    true,
  );
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') refreshReservations();
  });
  setInterval(() => {
    if (document.visibilityState === 'visible') refreshReservations();
  }, 60_000);
  window.addEventListener('hashchange', () => {
    if (location.hash === '#admin' && !state.owner) openLogin();
  });
}

/* ------------------------------------------------------------------ start */

async function boot() {
  bindEvents();
  const token = LS.get('token');
  try {
    if (token) {
      store.setToken(token);
      try {
        const r = await store.loadOwner();
        state.data = normalize(r.data);
        state.sha = r.sha;
        state.owner = true;
        state.viewer = 'owner';
      } catch (e) {
        if (![401, 403, 404].includes(e.status)) throw e;
        LS.del('token');
        store.setToken(null);
        toast('Tu sesión de editor ya no es válida. Entra otra vez.');
      }
    }
    if (!state.owner) {
      const r = await store.loadPublic();
      state.data = normalize(r.data);
    }
  } catch (e) {
    $('#main').innerHTML = `<div class="empty">No se pudo cargar la lista. Intenta de nuevo en un momento.<br><small>${esc(
      e.message,
    )}</small></div>`;
    return;
  }
  setupReservations();
  renderAll();
  document.body.classList.add('ready');
  if (location.hash === '#admin' && !state.owner) openLogin();
  else if (!state.owner && !state.viewer && reservations) openWelcome();
  refreshReservations();
}

boot();
