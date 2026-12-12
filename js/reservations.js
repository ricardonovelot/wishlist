// "Separado" marks from guests. They live in Cloud Firestore (free Firebase plan),
// NOT in the repo, so the owner never sees them by accident.
// One document per reserved item: reservations/{itemId} = { by, at }.
// Uses the Firestore REST API: no SDK, no login. firestore.rules limits what can be written.
import { sleep } from './util.js';

export function createReservations({ projectId, apiKey, demo }) {
  if (demo) return createDemoReservations();
  if (!projectId) return null;

  const base = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/reservations`;
  const qs = (params = {}) => {
    const p = new URLSearchParams(params);
    if (apiKey) p.set('key', apiKey);
    const s = p.toString();
    return s ? '?' + s : '';
  };

  async function fail(res) {
    let msg = res.statusText;
    try {
      const j = await res.json();
      msg = j.error?.message || msg;
    } catch {
      /* no JSON */
    }
    const err = new Error(msg);
    err.status = res.status;
    return err;
  }

  async function list() {
    const out = new Map();
    let pageToken = '';
    do {
      const res = await fetch(base + qs({ pageSize: '300', ...(pageToken ? { pageToken } : {}) }), { cache: 'no-store' });
      if (!res.ok) throw await fail(res);
      const j = await res.json();
      for (const d of j.documents || []) {
        out.set(d.name.split('/').pop(), {
          by: d.fields?.by?.stringValue || '',
          at: d.fields?.at?.timestampValue || d.createTime,
        });
      }
      pageToken = j.nextPageToken || '';
    } while (pageToken);
    return out;
  }

  /** Checks that the database answers, without reading any reservation. */
  async function ping() {
    const res = await fetch(base + qs({ pageSize: '1', 'mask.fieldPaths': 'x' }), { cache: 'no-store' });
    if (!res.ok) throw await fail(res);
    return true;
  }

  async function reserve(id, by) {
    const res = await fetch(base + qs({ documentId: id }), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: { by: { stringValue: by }, at: { timestampValue: new Date().toISOString() } },
      }),
    });
    if (res.status === 409) {
      const err = new Error('Ya estaba separado');
      err.code = 'taken';
      throw err;
    }
    if (!res.ok) throw await fail(res);
  }

  async function release(id) {
    const res = await fetch(`${base}/${encodeURIComponent(id)}${qs()}`, { method: 'DELETE' });
    if (!res.ok && res.status !== 404) throw await fail(res);
  }

  return { list, ping, reserve, release };
}

function createDemoReservations() {
  const KEY = 'wl.demo.res';
  const read = () => new Map(Object.entries(JSON.parse(localStorage.getItem(KEY) || '{}')));
  const write = (m) => localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(m)));
  return {
    async list() {
      await sleep(150);
      return read();
    },
    async ping() {
      return true;
    },
    async reserve(id, by) {
      await sleep(250);
      const m = read();
      if (m.has(id)) {
        const err = new Error('Ya estaba separado');
        err.code = 'taken';
        throw err;
      }
      m.set(id, { by, at: new Date().toISOString() });
      write(m);
    },
    async release(id) {
      await sleep(200);
      const m = read();
      m.delete(id);
      write(m);
    },
  };
}
