# Product Maturity Framework for PMs

Shared, zero-recurring-cost internal web app for running quarterly product maturity assessments across product teams.

![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020?style=flat-square&logo=cloudflare&logoColor=white)
![Cloudflare D1](https://img.shields.io/badge/Cloudflare-D1-F38020?style=flat-square&logo=cloudflare&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES%20Modules-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![No Frontend Framework](https://img.shields.io/badge/frontend-vanilla%20JS-0C7C59?style=flat-square)
![Cost Model](https://img.shields.io/badge/cost%20model-free%20tier-0C7C59?style=flat-square)
![License](https://img.shields.io/badge/license-internal-lightgrey?style=flat-square)

---

## Overview

Product Maturity Framework for PMs lets an admin send assessment links to product managers, collect PMF questionnaire results centrally, and compare maturity across teams, clusters, quarters, and years.

The app is designed for a practical internal workflow:

- admin creates self-serve or team-specific invite links
- PM opens `/invite/<signed-token>` and submits one assessment
- results are saved centrally in Cloudflare D1
- admin reviews dashboard, compare, history, teams, and exports
- no backend server, paid database, or frontend framework is required

## Core Flows

| Flow | What Happens |
| --- | --- |
| Admin dashboard | Open `/admin`, unlock with `ADMIN_TOKEN` or Cloudflare Access, then manage teams, invites, results, and exports. |
| Self-serve invite | Generate one generic link for a quarter. The receiver enters team details and answers the PMF questions. |
| Existing-team invite | Generate links for teams already configured in the dashboard. The receiver answers only the questionnaire. |
| Compare | Filter by cluster, team, year, quarter, or compare mode. All matching series are auto-selected and can be manually deselected. |
| History | Browse submitted assessments with filters and jump into the compare view. |

## Features

| Area | Capabilities |
| --- | --- |
| Questionnaire | Fixed PMF model with 4 dimensions and 18 scored questions. |
| Invite links | Signed links with token versioning, revoke, regenerate, copy link, and copy email text. |
| Team setup | Create teams manually or let PMs create teams through self-serve links. |
| Dashboard | Summary stats, recent submissions, and latest cluster snapshot radar chart. |
| Compare | Radar overlay for teams over time or multiple teams in a selected period. |
| History | Filterable archive of all submitted assessments. |
| Export | CSV and JSON exports for backup or analysis. |
| Auth | Shared admin token locally, optional Cloudflare Access email allowlist in production. |
| Cost | Built around Cloudflare Workers, static assets, D1, and Access free-tier usage. |

## Product Screens

### Dashboard Overview

The admin dashboard gives one central view of quarterly activity, latest submissions, and current maturity signals across teams and clusters.

![Product Maturity Framework dashboard overview](public/screenshots/dashboard-overview.png)

### Invite Distribution

Invite management is built around a lightweight internal workflow: pick a quarter, generate self-serve or team-specific links, then copy, regenerate, or revoke them as needed.

![Product Maturity Framework invite management](public/screenshots/invite-management.png)

### Compare View

The compare screen helps PMs look at team maturity across quarters or compare multiple teams side by side using the shared radar model.

![Product Maturity Framework compare view](public/screenshots/compare-view.png)

## Architecture

```mermaid
flowchart LR
  Admin["Admin / PMO"] --> AdminUI["/admin dashboard"]
  PM["Product Manager"] --> InviteUI["/invite/<signed-token>"]
  AdminUI --> API["Cloudflare Worker API"]
  InviteUI --> API
  API --> D1["Cloudflare D1"]
  API --> Assets["Static frontend assets"]
```

The frontend is plain HTML, CSS, and JavaScript modules under [`public/`](public/). The backend is a single Cloudflare Worker in [`worker.js`](worker.js). Database changes live in [`migrations/`](migrations/).

## Tech Stack

| Layer | Choice |
| --- | --- |
| Frontend | HTML, CSS, vanilla JavaScript ES modules |
| API | Cloudflare Worker |
| Database | Cloudflare D1 |
| Charts | Custom SVG radar chart |
| Auth | `ADMIN_TOKEN` and optional Cloudflare Access headers |
| Local tooling | Wrangler |

## Repository Structure

```text
.
├── public/
│   ├── index.html
│   ├── styles.css
│   └── src/
│       ├── api.js
│       ├── app.js
│       ├── chart.js
│       ├── data.js
│       └── scoring.js
├── migrations/
│   ├── 0001_initial.sql
│   └── 0002_self_serve_invites.sql
├── scripts/
│   └── seed-demo-data.mjs
├── docs/
│   └── product-maturity-phase-1.md
├── worker.js
├── wrangler.jsonc
├── package.json
└── README.md
```

## Local Development

### 1. Install dependencies

```bash
npm install
```

### 2. Create local secrets

```bash
cp .dev.vars.example .dev.vars
```

Set these values:

| Secret | Purpose |
| --- | --- |
| `ADMIN_TOKEN` | Token used to unlock the admin dashboard locally. |
| `INVITE_SECRET` | Long random string used to sign invite links. |
| `ADMIN_EMAILS` | Optional comma-separated allowlist for Cloudflare Access identities. |

### 3. Apply local migrations

```bash
npm run db:migrate:local
```

### 4. Run locally

```bash
npm run dev
```

Open:

```text
http://127.0.0.1:8787/admin
```

### 5. Seed demo data

With the local server running:

```bash
npm run seed:demo
```

This creates 10 demo teams and several quarters of submitted assessments so Dashboard, Compare, and History are populated immediately.

## Deployment

### 1. Create a D1 database

```bash
npx wrangler d1 create product-maturity-framework
```

Copy the returned `database_id` into [`wrangler.jsonc`](wrangler.jsonc).

### 2. Apply production migrations

```bash
npm run db:migrate:remote
```

### 3. Set production secrets

```bash
npx wrangler secret put ADMIN_TOKEN
npx wrangler secret put INVITE_SECRET
```

Optional:

```bash
npx wrangler secret put ADMIN_EMAILS
```

### 4. Deploy

```bash
npm run deploy
```

After deployment:

- admin dashboard: `/admin`
- PM questionnaire: `/invite/<signed-token>`
- health check: `/api/health`

## Cloudflare Access And Microsoft SSO

The app supports two admin auth modes:

| Mode | Use Case |
| --- | --- |
| `ADMIN_TOKEN` | Simple local or small-team admin access. |
| Cloudflare Access + `ADMIN_EMAILS` | Recommended production setup with Microsoft Entra ID or another identity provider. |

Recommended production policy:

- protect `/admin*` and `/api/admin/*` with Cloudflare Access
- leave `/invite/*` public so PM links work without login
- set `ADMIN_EMAILS` to the allowed admin email addresses
- keep `ADMIN_TOKEN` as emergency fallback access

## API Surface

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Health check. |
| `GET` | `/api/public/invite?token=...` | Resolve public invite details. |
| `POST` | `/api/public/submit` | Submit PMF answers from an invite link. |
| `GET` | `/api/admin/bootstrap` | Load teams, invites, assessments, and model data. |
| `POST` | `/api/admin/teams` | Create or update a team. |
| `DELETE` | `/api/admin/teams/:id` | Delete a team and linked records. |
| `POST` | `/api/admin/invites/generate` | Generate self-serve or team-linked invites. |
| `POST` | `/api/admin/invites/:id/regenerate` | Rotate an invite token. |
| `POST` | `/api/admin/invites/:id/revoke` | Revoke an invite token. |
| `DELETE` | `/api/admin/assessments/:id` | Delete an assessment and reopen the invite. |
| `GET` | `/api/admin/export` | Export all central data as JSON. |

## Data Model

| Table | Purpose |
| --- | --- |
| `teams` | Product teams, clusters, owner, and notes. |
| `invites` | Signed invite metadata, recipient info, status, token version, and self-serve settings. |
| `assessments` | Submitted questionnaire answers, guidance snapshot, submitter metadata, and period. |

## Security Notes

- Invite links are signed with `INVITE_SECRET`.
- Regenerating an invite increments the token version, invalidating the old link.
- Revoking an invite blocks submission from that link.
- Admin APIs require either `ADMIN_TOKEN` or an allowed Cloudflare Access email.
- Public invite APIs only expose the data required to complete a questionnaire.
- `.dev.vars`, `.wrangler/`, and `node_modules/` are ignored and should not be committed.

## Zero-Cost Assumptions

This project targets a quarterly internal workflow on free-tier Cloudflare products. That is appropriate when:

- the number of PM submissions is modest
- no paid SLA is required
- the organisation accepts free-tier platform limits
- Cloudflare Access free-tier rules are enough for admin access

If this becomes a business-critical internal product, consider adding audit logs, stronger role-based access control, automated email delivery, and production monitoring.

## Roadmap

- Add native email sending for invite distribution.
- Add audit log entries for admin actions.
- Add richer trend charts beyond radar overlays.
- Add per-cluster completion reports.
- Add configurable questionnaire versions.

## Contributing

See [`CONTRIBUTING.md`](CONTRIBUTING.md) for local setup, development expectations, and pull request guidance.

## Security

See [`SECURITY.md`](SECURITY.md) for reporting and handling security issues.

## Historical Note

[`docs/product-maturity-phase-1.md`](docs/product-maturity-phase-1.md) is the earlier product blueprint. The current implementation is intentionally leaner: vanilla frontend, Cloudflare Worker API, and D1 storage.
