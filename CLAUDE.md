# Wishlist: notes for Claude

Static site on GitHub Pages (`ricardonovelot/wishlist`, `main`, root). No build step. Plain HTML/CSS/ES modules.
Live at https://ricardonovelot.github.io/wishlist/

All content lives in the **private** repo `ricardonovelot/wishlist-data`:
`list.json` (items, interests, settings), `images/`, `reservations.json` (guests' reservations).
The site reads and writes it with a fine-grained token stored obfuscated in `js/keys.js`
(made by `scripts/setup-key.mjs`, which the owner runs). Low security on purpose; the owner chose this.

## Adding or changing items when the owner asks

1. Clone or pull `ricardonovelot/wishlist-data` (not this repo). The owner also edits from the site, and each edit is a commit.
2. Edit `list.json`. Keep it valid JSON, 2-space indent.
3. Commit with a short Spanish message like `Agregar: <título>` and push. The site reads it live; no deploy needed.

Push over HTTPS with the gh login (account `ricardonovelot`). The machine's SSH key belongs to a
different account (`ricardonovelo-01`) and cannot push here:
`gh repo clone ricardonovelot/wishlist-data -- -c credential.helper= -c 'credential.helper=!/opt/homebrew/bin/gh auth git-credential'`

Item shape (`items` array; **array order = priority**, first = most wanted; archived items go at the end):

```json
{
  "id": "k3j2a1lq8x",          // [a-z0-9], unique
  "title": "Nombre del artículo",
  "price": 1299,               // number in settings.currency, or null
  "links": [{ "label": "Amazon", "url": "https://..." }],   // label optional
  "image": "",                 // "", an https URL, or "images/<file>.jpg" in wishlist-data
  "comment": "Talla M, color negro",
  "createdAt": "YYYY-MM-DD",   // shows a "Nuevo" badge for 21 days
  "archived": false            // true = "ya lo tengo": hidden from guests
}
```

Interest shape (`interests` array, order = display order):
`{ "id", "title", "emoji", "description", "image", "links": [{label,url}] }`. Interests are general categories, not specific products.

If the owner gives only a product name, ask for or find a store link and an approximate price; do not invent prices.

## Do not

- Do not read, decode, list or print `reservations.json`. The owner must not see what was reserved for them unless they open «Ver separados» on purpose.
- Do not touch `settings.ownerPass` in `list.json` (the editor password hash).
- Do not read or print `js/keys.js`, and never write a token into any file yourself.

## Code map

- `js/app.js`: UI, render, owner CRUD, password login, drag & drop (SortableJS), guest reservations.
- `js/store.js`: GitHub contents API client for `wishlist-data`; demo store in localStorage.
- `js/reservations.js`: reserve/release with re-read and retry on conflicts.
- `scripts/setup-key.mjs`: owner runs it to store a new token.
- `demo/list.json`: sample data for demo mode only.
- Test locally: `python3 -m http.server 8765`, open `http://localhost:8765/?demo`.
