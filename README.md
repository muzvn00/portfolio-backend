# Back-end

The API behind www.anasmasti.com. Every request needs the `Api-Key-Access` header.

| Request | What it does |
| --- | --- |
| `POST /api/v1/contact` | Stores a message |
| `GET /api/v1/content` | Sends the `projects`, `skills` and `about` collections, sorted by `order` |
| `GET /api/v1/resume` | Sends the CV |

What a row looks like is written down in the [site’s README](https://github.com/muzvn00/portfolio-next#readme), under "Adding content".
