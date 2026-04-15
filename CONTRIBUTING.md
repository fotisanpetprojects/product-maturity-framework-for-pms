# Contributing

This project is an internal PM assessment tool. Keep changes pragmatic, easy to operate, and aligned with the zero-recurring-cost constraint unless the product owner explicitly changes that requirement.

## Local Setup

```bash
npm install
cp .dev.vars.example .dev.vars
npm run db:migrate:local
npm run dev
```

Open:

```text
http://127.0.0.1:8787/admin
```

Optional demo data:

```bash
npm run seed:demo
```

## Development Guidelines

- Keep the frontend dependency-free unless there is a clear reason to add a package.
- Keep Cloudflare free-tier operation in mind.
- Do not commit `.dev.vars`, `.wrangler/`, `node_modules/`, or generated local data.
- Keep questionnaire changes versioned in [`public/src/data.js`](public/src/data.js).
- Use migrations for D1 schema changes.
- Preserve both flows: `/admin` for central management and `/invite/<token>` for PM submissions.

## Validation

Run syntax checks before opening a pull request:

```bash
node --check worker.js
node --check public/src/app.js
node --check public/src/api.js
node --check public/src/chart.js
node --check public/src/data.js
node --check public/src/scoring.js
node --check scripts/seed-demo-data.mjs
```

For functional changes, also verify:

- admin dashboard opens
- self-serve invite can be generated
- public questionnaire can be submitted
- Compare and History reflect new submissions
- CSV and JSON exports still work

## Pull Request Checklist

- Describe the user-facing change.
- Mention any schema migration.
- Mention any new secrets or Cloudflare configuration.
- Include test or manual verification notes.
- Include screenshots for visible UI changes.
