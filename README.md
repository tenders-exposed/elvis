# Elvis

Elvis turns public procurement data into networks you can explore. Governments and companies are dots, and the contracts between them are lines. You can see who buys from whom, how much money moves, where competition is thin and which contracts carry red flags.

This repository is the web client. The API and the data importers are in [tenders-exposed/elvis-backend](https://github.com/tenders-exposed/elvis-backend).

- Project homepage: http://tenders.exposed
- Discussion forum: https://talk.tenders.exposed

## Branches

| Branch | What it is |
|---|---|
| `2.0` (default) | Elvis 2.0: a React client in [`web/`](web/), talking to the FastAPI service in `elvis-backend/v2`. |
| `master`, `develop`, `defense-elvis` | Elvis 1: the Ember app, which is also still at the root of `2.0` for reference. It talks to the legacy Node API. |

## What it does

- **Query builder** (`/network/new`) in five steps: countries and/or actors, year range, markets (a searchable CPV tree), what dots and lines represent (contracts or money), and a name. Counts narrow at each step.
- **Network page**, drawn with vis.js and Elvis 1's options:
  - Large networks are laid out in a Web Worker running a port of vis's own physics, so the page stays responsive at thousands of nodes and connections.
  - Controls: get a link, stop movement, redraw, fit, zoom, a threshold that hides small actors, merging actors into clusters, image export, a tour, and a debug panel for trying vis's physics, stabilization and clustering options.
  - The sidebar lists companies, governments and tenders. Details cover an actor, a relationship or a single contract, and link to the source notice.
- **Red flags and undisclosed amounts**, as Elvis 1 showed them: ⚑ marks on connections, flag tags and counts in the details, single bids underlined. An unknown amount shows a fruit.
- **Projects and sharing**: accounts, saved projects, read-only share links and a public gallery.
- Light and dark themes, and a phone layout.

## Running it

Start the API first: see [elvis-backend's README](https://github.com/tenders-exposed/elvis-backend/tree/2.0/v2). Then, with Node 22 or later:

```sh
cd web
npm ci
npm run dev          # http://localhost:5173, /api proxied to http://127.0.0.1:8123
```

To proxy to an API on another address, set `ELVIS_API`, e.g. `ELVIS_API=http://127.0.0.1:8124 npm run dev`.

## Tests

```sh
cd web
npm test             # unit tests (vitest)
npm run build        # type check and production build
npm run e2e          # browser walk-through against running servers (Playwright)
```

The end-to-end run goes from the welcome page through a sample-data network, its sidebar, details, red flags and a merge. It then covers accounts, saving, editing, sharing, the gallery and deleting, and it fails on any page error.

## Data

The data comes from [opentender.eu](https://opentender.eu), built by the DIGIWHIST project, and from [TED](https://ted.europa.eu), the EU's procurement journal. The backend's importers read both.

## License

    Copyright (C) 2015-2026 Members of the "tenders-exposed" GitHub organisation

    This program is free software: you can redistribute it and/or modify
    it under the terms of the GNU Affero General Public License as
    published by the Free Software Foundation, either version 3 of the
    License, or (at your option) any later version.

    This program is distributed in the hope that it will be useful,
    but WITHOUT ANY WARRANTY; without even the implied warranty of
    MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
    GNU Affero General Public License for more details.

    You should have received a copy of the GNU Affero General Public License
    along with this program.  If not, see <http://www.gnu.org/licenses/>.
