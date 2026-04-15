# Security Policy

## Supported Version

The main branch is the only supported version unless release branches are introduced later.

## Reporting A Vulnerability

Do not open a public issue for secrets, auth bypasses, token-signing problems, or data exposure risks.

Report security concerns directly to the repository owner or the internal product owner responsible for this tool.

Include:

- affected route or file
- impact
- reproduction steps
- whether a real secret, invite token, or assessment record was exposed
- suggested fix, if known

## Security Model

- Admin APIs require either `ADMIN_TOKEN` or Cloudflare Access email allowlist validation through `ADMIN_EMAILS`.
- Invite links are signed with `INVITE_SECRET`.
- Invite token regeneration increments token version and invalidates previous links.
- Public invite routes are intentionally accessible without login.
- PM invite links should be treated as sensitive because anyone with the link can submit that invite.

## Secret Handling

Never commit:

- `.dev.vars`
- Wrangler local state
- production Cloudflare secrets
- copied invite links from real assessment cycles
- exported JSON/CSV files containing real team results

## Production Recommendations

- Protect `/admin*` and `/api/admin/*` with Cloudflare Access.
- Leave `/invite/*` public unless the organisation requires SSO for all respondents.
- Use long random values for `ADMIN_TOKEN` and `INVITE_SECRET`.
- Rotate `ADMIN_TOKEN` after admin access changes.
- Export backups regularly and store them according to internal data policies.
