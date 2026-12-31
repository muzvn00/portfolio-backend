# Back-end

The API behind www.anasmasti.com, and the room where its visitors see each other. It runs on Cloudflare Workers, from [`worker/`](worker).

| Request | What it does |
| --- | --- |
| `POST /api/v1/contact` | Stores a message |
| `GET /api/v1/content` | Sends the `projects`, `skills` and `about` collections, sorted by `order` |
| `GET /api/v1/resume` | Sends the CV |
| `/visitors` | A WebSocket: who is on the site and where. What is said there is written at the top of [`visitors.js`](worker/src/visitors.js) |

Every request to `/api/v1` needs the `Api-Key-Access` header. `/visitors` answers only pages of the sites listed in `SITES`. What a row looks like is written down in the [site’s README](https://github.com/muzvn00/portfolio-next#readme), under "Adding content".

## On this computer

Needs Docker. It brings its own empty database and never reads `.env`.

```sh
cd worker
docker compose up
```

The API is then on `http://localhost:8080` with the key `local-test`. With it running:

```sh
docker compose exec worker npm test
```

## Settings

| Name | Where | What it is |
| --- | --- | --- |
| `DB_URL` | secret | The MongoDB address |
| `API_KEY` | secret | What the site sends as `Api-Key-Access` |
| `SITES` | `wrangler.jsonc` | Origins that may open `/visitors`, with spaces between them |

## The old one

`src/`, `netlify/` and `index.js` are the same API for Netlify. They stay until the Worker has proven itself, then they can go.
