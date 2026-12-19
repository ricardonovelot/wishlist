# Wishlist: notes for Claude

Static site on GitHub Pages (`ricardonovelot/wishlist`, `main`, root). No build step. Plain HTML/CSS/ES modules.
Live at https://ricardonovelot.github.io/wishlist/

All content lives in the **private** repo `ricardonovelot/wishlist-data`:
`list.json` (items, settings), `images/`, `reservations.json` (guests' reservations),
`perfil.md` (what Claude has learned about the owner's taste; read it before every research),
`investigaciones.md` (long research notes; the site does not show it),
`preguntas.json` (Claude's questions for the owner, and his answers; see below).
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
  "title": "Nombre del artículo",   // a clean product name, not the owner's literal words
  "price": 1299,               // number in settings.currency, or null
  "links": [{ "label": "Amazon", "url": "https://..." }],   // label optional
  "image": "",                 // "", an https URL, or "images/<file>.jpg" in wishlist-data
  "comment": "Talla M, color negro",   // shown to everyone: only what helps a guest buy right
  "note": "",                  // owner-only context for research; never shown in the list (edit form only)
  "createdAt": "YYYY-MM-DD",   // shows a "Nuevo" badge for 21 days
  "archived": false,           // true = "ya lo tengo": hidden from guests
  "picks": [],                 // researched options, see below
  "research": null,            // see below
  "removedPicks": [],          // only if the owner removed options on the site; see «Options the owner removes»
  "picksOrder": "owner"        // only if the owner reordered the options on the site; see «Options the owner reorders»
}
```

`title` is a plain product name, as a store would write it («Guitarra chica», «Donabe para arroz»). Not the owner's
literal words, and no parentheses with alternatives, doubts or specs («(o equivalente)», «(no ukelele)», «(8 piezas)»):
specs go in `comment`. (The owner asked for this on 2026-12-13.)

`comment` is read by guests. Put in it only what a guest needs to buy the right thing: size, measures, color,
material, the model or store the owner already chose. Never the owner's reasons, doubts, plans, what they own now,
or how they live («para fingerpicking», «no sé si…», «los míos son del mercado»): that goes in `note` and `perfil.md`.
Leave `comment` empty rather than fill it with context. (The owner asked for this on 2026-12-13.)

`price` is the owner's own price. Leave it `null` when there are picks: the site shows the picks' price range
and sorts by the price of the first option shown (the `top`, unless the owner reordered them).
Exception: when the owner gave their own product (in `links`) and asked for other suggestions, keep its price
in `price` (in `settings.currency`) and add the picks as alternatives with no `top` tier: the owner's choice is the main one.

The site no longer has «Intereses» (the owner dropped them, 2026-12-12): everything is a wishlist item.
Do not add to `interests`. An old `interests` array in `list.json` is ignored by the site and kept as it is on save.

### Two kinds of links: the owner's and the picks

The site labels them apart, so never mix them:

- `links` = links **the owner gave**. Shown as «Lo eligió <nombre>». Never put a link you found here.
- `picks` = options **Claude researched**. Shown as «Opciones investigadas con IA», with how they were chosen. The card shows only one quiet line
  («3 opciones investigadas con IA»); tiers (Mejor opción, Económica…) appear only in the detail view. The owner
  asked for a calm card and dislikes the word «picks» in the UI.

When the owner gives only a link: create the item from that page (title, price as shown, image URL if there is one)
and put the link in `links`. Do not add picks unless the owner asks.
Clean the URL first: drop tracking and list parameters (Amazon: keep only `https://www.amazon.com.mx/dp/<ASIN>`).
Claude's browser cannot open amazon.com.mx: for an Amazon link, ask the owner what the product is, and leave `price` null
unless they give it.

Pick shape (2–4 picks per item; one `top` is required, the others only when they add a real choice):

```json
{
  "tier": "top",             // top = Mejor opción, budget = Económica, upgrade = Premium, alt = También buena
  "name": "Marca y modelo exactos",
  "store": "Tienda",
  "url": "https://...",      // a product page you opened and checked, not a search page
  "price": 2900,             // price you saw on that page; null if unknown
  "currency": "USD",         // only when the price is not in settings.currency (import shops)
  "why": "2–3 sentences: why this one, for the owner, and its trade-off.",
  "tags": ["Hecho en México", "Para toda la vida"],   // short, only if true
  "image": "",               // https image URL from the store, or ""
  "links": [{ "label": "Hombre", "url": "https://..." }]   // optional: one button per cut or variant
}
```

Research shape: `{ "status": "pending" | "done", "requestedAt": "YYYY-MM-DD", "date": "YYYY-MM-DD",
"summary": "How we chose, 2–4 sentences: what was compared and what mattered.", "sources": [{ "label", "url" }],
"guide": [{ "q": "¿Curado o esmaltado?", "a": "Curado: …\nEsmaltado: …" }] }`.

`guide` is «Para entender las opciones», shown above the picks. Add it whenever the picks differ by something a
guest who knows nothing would not understand (curado/esmaltado, 86 % vs 100 % merino, g/m², nylon/steel strings,
regular/wide mouth, sizes). 1–3 questions; each answer 1–2 short sentences, one option per line (`\n`). The owner
asked for this for every product.
The owner marks an item `pending` from the site with «Pedir investigación a Claude».

A pick may also be a place to look instead of one product: Facebook Marketplace, secondhand, a local market,
an artisan fair. Then `url` is "" or a map or page of one specific place (name and address), never a news article, `price` is null unless you saw real prices,
and `why` says exactly what to search for and what to check. The owner asked for these; use them when they fit
(cast iron and wool age well secondhand; clay from markets needs a lead-free seal).

Guests read `why` and `summary`: write them for anyone, in Spanish, without addressing the owner as «tú».
Keep them short: `why` at most 2 short sentences (about 30 words), `summary` at most 2 sentences.
Put the long version (comparisons, fit notes, what was ruled out) in `investigaciones.md` in wishlist-data.

### Options the owner removes

In editor mode each option in the detail view has a trash button (the owner asked for this on 2026-12-16), with an
optional «¿Por qué?». The site moves the option to the item's `removedPicks` and commits
`Quitar opción: <option> (<item>)`. «Quitar esta opción» in the edit form records one too, without a reason.
Removing the last option also clears `research`, unless it is `pending`.

```json
"removedPicks": [{ "name": "…", "store": "…", "url": "…", "price": 3306, "currency": "USD", "tier": "upgrade",
                   "reason": "muy pesada", "at": "YYYY-MM-DD",
                   "noted": "YYYY-MM-DD" }]   // only `noted` is yours; the site writes the rest
```

- Never suggest a removed option again for that item, and weigh the reasons in other research too.
- Whenever you pull, act on records with no `noted`. Write the reason to `perfil.md` («Confirmado» when the owner gave
  one; with none, at most a dated guess in «Por confirmar»). Fix a `summary` or `guide` that still mentions the option.
  If the `top` went, tell the owner and propose a new research instead of promoting another option yourself.
  Then set `noted` and commit it with your other changes. Never delete records.

### Options the owner reorders

In editor mode each option in the detail view also has a drag handle (⠿); with the handle focused, the arrow keys
move it too (the owner asked for this on 2026-12-17). The site then saves `picks` in the new order, sets
`"picksOrder": "owner"` and commits `Ordenar opciones: <item>`. With that flag the site shows the options in array
order, for guests too, and uses the first one for the card photo and the price sort; tiers keep their labels.
Without it, options show by tier (top, budget, upgrade, alt), whatever their order in the array.

- Keep the owner's order when you edit picks. Add new picks at the end, and never reorder them yourself.
- A new research that replaces all the options drops `picksOrder` (it no longer fits); tell the owner.
- What the owner put first says what they value: note it in `perfil.md` («Por confirmar», dated).

## Researching (“investiga Japan Donabe”, “investiga lo pendiente”)

Aim for Wirecutter quality: picks a careful expert would stand behind, for this owner.

1. Pull `wishlist-data`. Read `perfil.md` and the item's `comment`, `note` (what the owner wants it for) and
   `removedPicks` (options the owner rejected).
   «Lo pendiente» = items with `research.status == "pending"`. A new name = create the item first.
   First ask whether a simpler or more ingenious solution exists: not buying, using what the owner already has,
   doing it themselves, or one thing that replaces several (their example: door frames or trees instead of a
   pull-up bar). If there is one, tell the owner first and note it in `investigaciones.md`; also flag items that
   overlap or sets bigger than needed. «La idea no es comprar por comprar y más bien ser más libre al tener menos»
   (the owner asked for this on 2026-12-13). Don't remove items yourself: propose it.
2. Research for real: expert reviews and long-term tests, makers, owner forums, and stores in the owner's region.
   Compare several candidates before choosing. Weigh what `perfil.md` says; respect «Confirmado», use «Por confirmar» with care.
3. Open every pick's product page. Check that it is in stock and copy the price you see. Never invent or guess a price.
4. Write the picks and `research` (`status: "done"`, `date`, `summary`, `sources`). Keep the owner's `links` as they are.
   Add the long notes to `investigaciones.md`.
5. Commit `Investigar: <título>` and push. Tell the owner the top pick and why, in a few lines.
6. Update `perfil.md` with what you learned: what the owner says they want or dislike, picks they keep or remove.
   Something they say as a rule goes in «Confirmado»; your inferences go in «Por confirmar». Date each line.
   Commit it with the research.
   Do this also outside a research: the owner often gives context in passing (sizes, home, habits, a material they
   dislike, why they like a store). Write each detail to `perfil.md` right away, and check whether it changes picks
   that are already published (for example a bed size makes a blanket too small).

## Questions for the owner (`preguntas.json`)

When you need something from the owner (a size, a choice, a detail of his home), put it in `preguntas.json` in
wishlist-data instead of a long list in chat. He answers in the site, in editor mode: button «Preguntas» in the editor bar, or
https://ricardonovelot.github.io/wishlist/#preguntas. Each answer saves itself as a commit `Responder: <tema>`.
A short question you need right now can still go in chat.

```json
{
  "id": "pie-talla",                 // [a-z0-9-], unique
  "topic": "Zuecos Bedrock",         // short label above the question
  "itemId": "o9slhz3ruc",            // optional: shows the item's photo; a tap opens its detail
  "q": "¿Cuánto mide tu pie?",
  "help": "One or two short sentences: why it matters or how to measure.",
  "fields": [                        // one card can hold several fields
    { "key": "largo", "label": "Largo del pie", "type": "number", "unit": "cm", "placeholder": "Ej. 26.5" },
    { "key": "talla", "label": "Tu talla", "type": "text" },
    { "key": "uso", "label": "¿Cuándo?", "type": "multi", "options": ["En casa", "Para dormir"] },
    { "key": "a", "type": "choice", "options": ["Sí", "No", "No sé"] }   // label only when there are several fields
  ],
  "askedAt": "YYYY-MM-DD",
  "answer": { "largo": "26.4", "uso": ["En casa"], "note": "free text", "at": "ISO time" },  // the site writes this
  "done": "YYYY-MM-DD",              // you write this after acting on the answer
  "result": "What you changed, one sentence for the owner."
}
```

Every card also has a free «Otra respuesta o un comentario» box (`answer.note`). Numbers are saved as typed text.
Never change `answer` yourself. Write questions to the owner as «tú», in short Spanish.

«Revisa mis respuestas»: pull, take the questions with an `answer` and no `done`, and act on each one (picks, items,
`perfil.md`). Then set `done` and `result` on each, commit `Revisar respuestas` and push, and tell the owner in a few lines
what changed. Done questions stay in the file; the site shows them under «Ya resueltas».

## Do not

- Do not read, decode, list or print `reservations.json`. The owner must not see what was reserved for them unless they open «Ver separados» on purpose.
- Do not touch `settings.ownerPass` in `list.json` (the editor password hash).
- Do not read or print `js/keys.js`, and never write a token into any file yourself.

## Code map

- `js/app.js`: UI, render, owner CRUD, password login, drag & drop (SortableJS), guest reservations.
- `js/store.js`: GitHub contents API client for `wishlist-data`; demo store in localStorage.
- Loading: `main` stays hidden until `body.ready`, so every start path must end in `renderAll()` or a message.
  Reads give up after 20 s and the list is retried once; an inline script in `index.html` offers a reload after
  25 s if the app never starts. SortableJS (CDN) loads on demand for the owner only: never put a blocking
  third-party script before `js/app.js` (module scripts wait for `defer` scripts and for stylesheets, which is why
  the Google Fonts CSS loads with `media="print"` and swaps itself on).
- Speed (a guest's phone on slow data was slow to open the site, 2026-12-19):
  - `boot()` shows the copy of the list this device saved last time (`localStorage` `wl.listCache`, `{ sha, data }`)
    and swaps in the fresh one when it arrives, only if its sha changed and nothing was edited meanwhile
    (`listTouched`). `persist()` saves the copy after each save. Demo mode skips all this.
  - An inline module in `index.html` starts the list read (`startListEarly`) while `app.js` is still downloading;
    `boot()` takes it with `takeEarlyList()`. Every module has a `<link rel="modulepreload">` there: add new ones too.
  - `getJson` reads files raw (GitHub sends contents uncompressed: raw is a quarter smaller than base64 JSON) and
    computes the sha itself (SHA-1 of `blob <size>\0` + bytes, the git blob sha).
  - `imgHtml` asks store image servers for 600 px wide photos (`sizedImage`: Shopify, Amazon, Scene7, Decathlon,
    VTEX); some originals were 5000 px and 700 KB. If the small copy fails, the original is tried (`data-full`).
- `js/reservations.js`: reserve/release with re-read and retry on conflicts.
- Questions view (editor mode only): section «owner: Claude's questions» in `js/app.js`; `#preguntas` opens it.
- `scripts/setup-key.mjs`: owner runs it to store a new token.
- `demo/list.json`, `demo/preguntas.json`: sample data for demo mode only.
- Item detail view: `#ver-<id>` opens it (shareable link). In editor mode, `removePick` (trash button on each
  option) asks with `promptBox` and redraws the view in place with `refreshDetail`. `initPickSort` (drag handle) and
  `movePick` (arrow keys) reorder options through `reorderPicks`, which matches them by `pickKey` (name, url, store).
- Test locally: `python3 -m http.server 8765`, open `http://localhost:8765/?demo`.
