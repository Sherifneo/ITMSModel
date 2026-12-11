# SBAHC PMTS — Business Plan

What's proposed, discussed, or scoped but not yet built. This is the
**forward-looking** document — for what already exists, see
`PMTS-Business-Model.md` and `PMTS-Feature-Map.md`.

**How this file is maintained** (see also the instruction in `CLAUDE.md`):
- Add a bullet here for anything newly proposed, discussed, or scoped but
  not yet built — including ideas raised in conversation that haven't been
  implemented, not just formally-approved roadmap items.
- High level only — one short paragraph max per item. Detailed
  spec/architecture belongs in a plan-mode plan file or a dedicated doc
  linked from here, not inlined.
- When an item ships, move it to `PMTS-Business-Model.md` under Shipped —
  don't leave it duplicated in both files.
- If a planned item is later dropped, don't delete it — ~~strike it
  through~~ with a one-line reason, so history survives.

---

## Planned / proposed (not yet built)

- **Self-hosting migration** — move off Hostinger shared hosting to
  SBAHC-owned infrastructure (on-prem or private cloud VM). Solves the
  recurring `.env`-wipe-on-deploy issue as a side effect. Mostly
  infrastructure work, not application rework.

- **Microsoft Entra ID / Active Directory authentication** — replace/
  augment local scrypt login with OAuth2/OIDC (MSAL) SSO, map AD security
  groups to PMTS roles. `users.external_identity` column already reserved
  for this.

- **Microsoft Graph employee/manager directory sync** — Azure app
  registration, `User.Read.All` Graph permission, pull employee name/
  title/department + reporting-manager chain (`$expand=manager`) into the
  `users` table. Read-only sync, no PHI/compliance concerns — lower-risk
  than the items below, could ship independently of Entra SSO.

- **D365 Finance & Operations OData/Data API integration** — feasible but
  requires its own scoping pass: Azure AD app registration with
  F&O-scoped permissions, OData pagination/throttling handling, and an
  explicit decision on what data flows and in which direction (read-only
  vs. two-way).

- **HIS (Health Information System) integration for clinical staff** —
  technically feasible (typically HL7/FHIR, not simple REST) but flagged
  as the highest-risk item: connecting HIS pulls this system into
  JCI/CBAHI/NCA-HCIS clinical compliance scope, which the system was
  deliberately architected to stay outside of (hard rule: no PHI, ever).
  Needs a dedicated compliance + architecture review before any
  implementation work starts, not just a technical connector.
