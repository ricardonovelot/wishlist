// Where the list lives: data/list.json in the GitHub repo.
// - Visitors read the copy that GitHub Pages serves (no token, ~1 min behind).
// - The owner reads and writes through the GitHub API with a fine-grained token.
// - Demo mode (localhost + ?demo) keeps everything in localStorage, for testing.
import { b64EncodeUtf8, b64DecodeUtf8, sleep } from './util.js';

export function createStore({ repo, demo }) {
  if (demo) return createDemoStore(repo);

  let token = null;
  const contents = (path) =>
    `/repos/${repo.owner}/${repo.name}/contents/${path.split('/').map(encodeURIComponent).join('/')}`;

  async function api(path, { method = 'GET', body } = {}) {
    const res = await fetch('https://api.github.com' + path, {
      method,
      cache: 'no-store',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: 'Bearer ' + token,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) {
      let msg = res.statusText;
      try {
        msg = (await res.json()).message || msg;
      } catch {
        /* no JSON body */
      }
      const err = new Error(msg);
      err.status = res.status;
      throw err;
    }
    return res.status === 204 ? null : res.json();
  }

  return {
    demo: false,
    setToken(t) {
      token = t;
    },
    async loadPublic() {
      const res = await fetch(`${repo.dataPath}?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`No se pudo leer la lista (${res.status})`);
      return { data: await res.json(), sha: null };
    },
    async loadOwner() {
      const f = await api(`${contents(repo.dataPath)}?ref=${repo.branch}`);
      return { data: JSON.parse(b64DecodeUtf8(f.content)), sha: f.sha };
    },
    async saveData(data, sha, message) {
      const r = await api(contents(repo.dataPath), {
        method: 'PUT',
        body: {
          message,
          content: b64EncodeUtf8(JSON.stringify(data, null, 2) + '\n'),
          sha,
          branch: repo.branch,
        },
      });
      return r.content.sha;
    },
    /** Commits a JPEG to the repo and returns the path to store in the item. */
    async uploadImage(path, base64) {
      await api(contents(path), {
        method: 'PUT',
        body: { message: `Subir imagen ${path}`, content: base64, branch: repo.branch },
      });
      return path;
    },
    async deleteFile(path, message) {
      const f = await api(`${contents(path)}?ref=${repo.branch}`);
      await api(contents(path), { method: 'DELETE', body: { message, sha: f.sha, branch: repo.branch } });
    },
  };
}

function createDemoStore(repo) {
  const KEY = 'wl.demo.data';
  async function load() {
    const saved = localStorage.getItem(KEY);
    if (saved) return { data: JSON.parse(saved), sha: 'demo' };
    const res = await fetch(`${repo.dataPath}?t=${Date.now()}`, { cache: 'no-store' });
    return { data: await res.json(), sha: 'demo' };
  }
  return {
    demo: true,
    setToken() {},
    loadPublic: load,
    loadOwner: load,
    async saveData(data) {
      await sleep(350);
      localStorage.setItem(KEY, JSON.stringify(data));
      return 'demo';
    },
    async uploadImage(_path, _base64, dataUrl) {
      await sleep(200);
      return dataUrl;
    },
    async deleteFile() {},
  };
}
