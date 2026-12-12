# Wishlist: notes for Claude

Static site on GitHub Pages (`main` branch, root). No build step. Plain HTML/CSS/ES modules.
Live at https://ricardonovelot.github.io/wishlist/

## Adding or changing items when the owner asks

All list content is in `data/list.json`. To add items:

1. `git pull` first. The owner also edits from the site, and each edit is a commit.
2. Edit `data/list.json`. Keep it valid JSON, 2-space indent.
3. Commit with a short Spanish message like `Agregar: <título>` and push. Pages redeploys in ~1 min.

Push over HTTPS with the gh login (account `ricardonovelot`). The machine's SSH key belongs to a
different account (`ricardonovelo-01`) and cannot push here. Clone with
`gh repo clone ricardonovelot/wishlist -- -c credential.helper= -c 'credential.helper=!gh auth git-credential'`
or use `https://github.com/ricardonovelot/wishlist.git` as the remote.

Item shape (`items` array; **array order = priority**, first = most wanted; archived items go at the end):

```json
{
  "id": "k3j2a1lq8x",          // 4–24 chars, [a-z0-9] only (Firestore rule depends on it). Must be unique.
  "title": "Nombre del artículo",
  "price": 1299,               // number in settings.currency, or null
  "links": [{ "label": "Amazon", "url": "https://..." }],   // label optional
  "image": "",                 // "", an https URL, or "images/<file>.jpg" in this repo
  "comment": "Talla M, color negro",
  "createdAt": "YYYY-MM-DD",   // shows a "Nuevo" badge for 21 days
  "archived": false            // true = "ya lo tengo": hidden from guests
}
```

Interest shape (`interests` array, order = display order):
`{ "id", "title", "emoji", "description", "image", "links": [{label,url}] }`. Interests are general categories, not specific products.

If the owner gives only a product name, ask for or find a store link and an approximate price; do not invent prices.

## Do not

- Do not read, list or print the guests' reservations (Firestore collection `reservations`). The owner must not see what was reserved for them unless they open «Ver separados» on purpose.
- Do not put reservations in the repo.
- Do not commit tokens. The owner's GitHub token lives only in their browser's localStorage.

## Code map

- `js/app.js`: UI, render, owner CRUD, drag & drop (SortableJS), guest reservations.
- `js/store.js`: reads/writes `data/list.json` through the GitHub contents API; demo store in localStorage.
- `js/reservations.js`: Firestore REST client for `reservations/{itemId}`.
- `firestore.rules`: what guests may write.
- Test locally: `python3 -m http.server 8765`, open `http://localhost:8765/?demo`.
