// Everything lives in the private repo DATA (see config.js), read and written
// through the GitHub contents API with the key in keys.js.
// - list.json: items, interests, settings (order of items = priority)
// - reservations.json: guests' "separado" marks, base64-encoded so nobody reads them by accident
// - images/: photos uploaded from the site
// - preguntas.json: Claude's questions for the owner and his answers (editor mode only)
// Demo mode (localhost + ?demo) keeps everything in localStorage instead.
import { KEY } from './keys.js';
import { b64EncodeUtf8, b64DecodeUtf8, sleep } from './util.js';

function revealKey(key) {
  if (!key || !key.k || !key.d) return null;
  const k = Uint8Array.from(atob(key.k), (c) => c.charCodeAt(0));
  const d = Uint8Array.from(atob(key.d), (c) => c.charCodeAt(0));
  return new TextDecoder().decode(d.map((b, i) => b ^ k[i % k.length]));
}

// index.html asks for the list while app.js is still on its way (startListEarly), and app.js takes
// that answer (takeEarlyList): on a first visit the list is the slowest part of opening the site.
let early;
export function startListEarly(data) {
  if (early !== undefined || !revealKey(KEY)) return; // app.js started without it, or there is no key yet
  early = createStore({ data }).loadList();
  early.catch(() => {}); // app.js reports the error; this only avoids a console warning
}
export function takeEarlyList() {
  const p = early || null;
  early = null;
  return p;
}

export function createStore({ data, demo }) {
  if (demo) return createDemoStore();

  const token = revealKey(KEY);
  const contents = (path) =>
    `/repos/${data.owner}/${data.repo}/contents/${path.split('/').map(encodeURIComponent).join('/')}`;

  async function api(path, { method = 'GET', body, accept } = {}) {
    // A read on a bad connection can hang with no answer: give up after 20 s so the page can say so.
    // Writes have no limit, because a write cut off on our side may still be saved on GitHub.
    const ctrl = method === 'GET' ? new AbortController() : null;
    const timer = ctrl && setTimeout(() => ctrl.abort(), 20000);
    const res = await fetch('https://api.github.com' + path, {
      method,
      cache: 'no-store',
      signal: ctrl?.signal,
      headers: {
        Accept: accept || 'application/vnd.github+json',
        Authorization: 'Bearer ' + token,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    }).finally(() => clearTimeout(timer));
    if (!res.ok) {
      let msg = res.statusText;
      try {
        msg = (await res.json()).message || msg;
      } catch {
        /* no JSON body */
      }
      const err = new Error(msg);
      err.status = res.status;
      err.rateLimited = res.headers.get('x-ratelimit-remaining') === '0';
      throw err;
    }
    return res.status === 204 ? null : res;
  }

  // The raw file, not the JSON wrapper with base64 content: a quarter less to download, and it also
  // works past 1 MB, where the wrapper comes without content. The sha that the next save needs is
  // the file's git blob id, computed here the way git does.
  async function getJson(path) {
    const res = await api(`${contents(path)}?ref=${data.branch}`, { accept: 'application/vnd.github.raw' });
    const bytes = new Uint8Array(await res.arrayBuffer());
    return { text: new TextDecoder().decode(bytes), sha: await blobSha(bytes) };
  }

  async function blobSha(bytes) {
    const head = new TextEncoder().encode(`blob ${bytes.length}\0`);
    const all = new Uint8Array(head.length + bytes.length);
    all.set(head);
    all.set(bytes, head.length);
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-1', all));
    return [...hash].map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  async function putFile(path, contentB64, sha, message) {
    const r = await (
      await api(contents(path), {
        method: 'PUT',
        body: { message, content: contentB64, branch: data.branch, ...(sha ? { sha } : {}) },
      })
    ).json();
    return r.content.sha;
  }

  const imageCache = new Map();

  return {
    demo: false,
    ready: !!token,
    async loadList() {
      const { text, sha } = await getJson(data.listPath);
      return { data: JSON.parse(text), sha };
    },
    saveList(list, sha, message) {
      return putFile(data.listPath, b64EncodeUtf8(JSON.stringify(list, null, 2) + '\n'), sha, message);
    },
    /** Returns { map: Map(itemId -> {by, at}), sha }. A missing file means nothing is reserved. */
    async loadReservations() {
      try {
        const { text, sha } = await getJson(data.reservationsPath);
        const j = JSON.parse(text);
        const obj = j.d ? JSON.parse(b64DecodeUtf8(j.d)) : {};
        return { map: new Map(Object.entries(obj)), sha };
      } catch (e) {
        if (e.status === 404) return { map: new Map(), sha: null };
        throw e;
      }
    },
    saveReservations(map, sha) {
      const encoded = { v: 1, nota: 'Regalos separados. Codificado a propósito.', d: b64EncodeUtf8(JSON.stringify(Object.fromEntries(map))) };
      return putFile(data.reservationsPath, b64EncodeUtf8(JSON.stringify(encoded) + '\n'), sha, 'Actualizar');
    },
    /** Claude's questions for the owner. A missing file means there are none yet. */
    async loadQuestions() {
      try {
        const { text, sha } = await getJson(data.questionsPath);
        return { data: JSON.parse(text), sha };
      } catch (e) {
        if (e.status === 404) return { data: { questions: [] }, sha: null };
        throw e;
      }
    },
    saveQuestions(doc, sha, message) {
      return putFile(data.questionsPath, b64EncodeUtf8(JSON.stringify(doc, null, 2) + '\n'), sha, message);
    },
    /** Commits a JPEG and returns the path to store in the item. */
    async uploadImage(path, base64) {
      await putFile(path, base64, null, `Subir imagen ${path}`);
      return path;
    },
    async deleteFile(path, message) {
      const f = await (await api(`${contents(path)}?ref=${data.branch}`)).json();
      await api(contents(path), { method: 'DELETE', body: { message, sha: f.sha, branch: data.branch } });
    },
    /** The repo is private, so its images are fetched with the key and shown as blob URLs. */
    imageUrl(path) {
      if (!imageCache.has(path)) {
        imageCache.set(
          path,
          api(`${contents(path)}?ref=${data.branch}`, { accept: 'application/vnd.github.raw' })
            .then((r) => r.blob())
            .then((b) => URL.createObjectURL(b))
            .catch((e) => {
              imageCache.delete(path);
              throw e;
            }),
        );
      }
      return imageCache.get(path);
    },
  };
}

function createDemoStore() {
  const KEY_LIST = 'wl.demo.data';
  const KEY_RES = 'wl.demo.res';
  const KEY_Q = 'wl.demo.questions';
  return {
    demo: true,
    ready: true,
    async loadList() {
      const saved = localStorage.getItem(KEY_LIST);
      if (saved) return { data: JSON.parse(saved), sha: 'demo' };
      const res = await fetch(`demo/list.json?t=${Date.now()}`, { cache: 'no-store' });
      return { data: await res.json(), sha: 'demo' };
    },
    async saveList(list) {
      await sleep(300);
      localStorage.setItem(KEY_LIST, JSON.stringify(list));
      return 'demo';
    },
    async loadReservations() {
      await sleep(120);
      return { map: new Map(Object.entries(JSON.parse(localStorage.getItem(KEY_RES) || '{}'))), sha: 'demo' };
    },
    async saveReservations(map) {
      await sleep(200);
      localStorage.setItem(KEY_RES, JSON.stringify(Object.fromEntries(map)));
      return 'demo';
    },
    async loadQuestions() {
      const saved = localStorage.getItem(KEY_Q);
      if (saved) return { data: JSON.parse(saved), sha: 'demo' };
      const res = await fetch(`demo/preguntas.json?t=${Date.now()}`, { cache: 'no-store' });
      return { data: res.ok ? await res.json() : { questions: [] }, sha: 'demo' };
    },
    async saveQuestions(doc) {
      await sleep(250);
      localStorage.setItem(KEY_Q, JSON.stringify(doc));
      return 'demo';
    },
    async uploadImage(_path, _base64, dataUrl) {
      await sleep(200);
      return dataUrl;
    },
    async deleteFile() {},
    async imageUrl(path) {
      return path;
    },
  };
}
