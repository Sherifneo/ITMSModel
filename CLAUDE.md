# SBAHC PMTS — Project Management & Ticketing System

Internal tool for Sultan Bin Abdulaziz Humanitarian City (SBAHC). Combines an
IT/multi-department service desk (ServiceNow-style) with project management
(Jira-style boards) in **one repo, one app**, role-based access. Internal staff
only — never public-facing.

## Status

**Phase: UAT — backend and frontend both live and wired together.**

- **Backend** (`backend/`): Express + MySQL on Hostinger, deployed via
  Git-connected Node.js app + Passenger, running at
  `https://your-app.example.com`. Real auth (scrypt +
  hashed bearer sessions), guarded ticket workflow with SLA stamps, approvals
  (ticket/reassignment/task-review → ICT Manager), projects/tasks/escalations,
  notifications, audit log, read-only `/users` directory. Migrated + seeded
  (13 users, 18 projects, full service catalog). Unit tests in `backend/test/`
  (`npm test`).
- **Frontend** (`frontend/`): React SPA at
  `https://your-app.example.com`, deployed via GitHub `deploy`
  branch auto-deploy. `src/store.jsx` now calls the live API (`src/api.js`)
  instead of in-memory data — real login, tickets/projects/approvals/
  notifications fetched and mutated server-side, ticket detail lazy-loaded per
  ticket. `src/data.js` keeps static reference tables (departments, sections,
  categories) and a live-populated user-directory cache.
- **Known gaps (honest, not silently faked):** task chat/approve, ticket file
  attachments, per-ticket priority override, and ticket→project-task promotion
  have no backend endpoint yet — those UI actions show an in-app message
  rather than pretending to persist. Wire up as their endpoints ship.
- **Operational note:** Hostinger's Node app wipes the deployed app's `.env`
  on every auto-deploy (it lives in the Passenger-managed version folder, not
  a persistent location) — re-apply via SSH after each backend push, or move
  to the panel's own Environment Variables UI once its startup-file field is
  reachable (see DEPLOYMENT-LOG-UAT.md).
- **Rotate the seed password** (`SEED_DEFAULT_PASSWORD`, distributed to the
  owner) before wider UAT rollout — it is a shared temporary password for all
  seeded accounts.

## Tech stack

- **Frontend:** React 18 + Vite SPA, react-router-dom. No UI framework — custom
  "liquid glass" (iOS-style) design system in `frontend/src/glass.css`.
- **Backend (planned):** Node + Express + MySQL. Hand-written numbered SQL
  migrations (idempotent `schema.sql` + incremental files + `migrate.js`),
  parameterized queries only, bearer-token auth with hashed session tokens,
  scrypt password hashing. Local accounts, admin-created; `users.external_identity`
  column reserved for future AD/Entra sync.
- **Hosting (planned):** Hostinger shared — Node.js Web App type, Git-connected
  auto-deploy. MySQL at localhost on the same host.
- **i18n:** Bilingual English/Arabic with full RTL. All UI strings go through
  `frontend/src/i18n.js` — never hardcode a user-visible string.

## HARD RULES — no exceptions

1. **No PHI, ever.** No patient names, MRNs, or clinical data anywhere in the
   system, seed data, tickets, examples, or logs. The ticket form carries a
   visible warning. This keeps the system out of JCI/CBAHI information-security
   scope.
2. **UAT before production, always.** Two genuinely separate stacks (separate
   subdomains, backends, databases). Every change — however trivial — deploys
   to UAT, is verified there, and reaches production only after the owner's
   explicit approval. Never push to production unprompted.
3. **Ask before:** destructive/data-losing schema changes, anything touching
   auth flows, anything hard to undo. Don't ask before obvious bug fixes,
   tests, or error-message improvements.
4. **Parameterized SQL only** (when the backend exists). No string-built queries.
5. **utf8mb4 everywhere** — Arabic content must round-trip.

## Deployment logs (two-tier)

- `DEPLOYMENT-LOG-UAT.md` — technical entry for **every UAT deploy**: files,
  root causes, migration numbers, verification steps.
- `RELEASE-NOTES-PROD.md` — entry **only on explicit owner approval for
  production**: version, date/time, plain-language bullets a non-technical
  reader understands. No file names, no jargon.

## Planning docs (three-file structure) — read first, update after every dev session

Three repo-root docs together are the standing picture of the project.
**Read all three before starting new work**, and **update the relevant
one(s) at the end of every completed development session** (after the
feature/fix is verified working, not mid-session). Never collapse these
back into one file — they have different audiences and update cadences.

- **`PMTS-Feature-Map.md`** — a structural inventory that mirrors the app's
  real left-nav order exactly (`1. Dashboard`, `2. Tickets` → `2.1 New
  Ticket` → `2.1.1 <field/feature>`, etc.). Only describes what exists in
  the UI today — no plans, no roadmap. When a screen/tab/feature ships, add
  it in its correct nav position (renumbering siblings if it lands mid-list,
  never just appended at the end). Role gates on a feature are worth a
  one-line note next to it.
- **`PMTS-Business-Model.md`** — current-state summary: what the system is,
  the stack, the hard rules, and a **Shipped** log of completed work grouped
  by area (not by nav position — this is thematic, the feature map is
  structural). Add a one- or two-line bullet here after every session,
  high level only, no line numbers, no code.
- **`PMTS-Business-Plan.md`** — forward-looking only: proposed, discussed,
  or scoped-but-not-built work, including ideas raised in conversation that
  haven't been implemented yet (e.g. future integrations). When an item
  ships, move its bullet to `PMTS-Business-Model.md` under Shipped — don't
  leave it duplicated in both files.

Shared rule across all three: if an item is later removed/reversed, never
delete the line — strike it through (`~~like this~~`) with a one-line
reason, so history survives. These three are separate from
`DEPLOYMENT-LOG-UAT.md` (which stays deploy-technical: files, migrations,
verification steps) — the three planning docs are the
non-technical-enough-to-skim picture of what the system does, how it's
organized on screen, and where it's headed.

## Branch strategy (planned)

- `main` → production. `uat` → UAT. Feature work branches off `uat`, merges to
  `uat` (auto-deploys to UAT), and `uat` merges to `main` only on owner approval.

## Environments (to be filled in when Hostinger is configured)

| | UAT | Production |
|---|---|---|
| Frontend URL | TBD | TBD |
| Backend URL | TBD | TBD |
| Database | TBD | TBD |

## Domain model (agreed with owner)

- **Multi-department service desk:** queues for EITD (ICT), OSPR (Projects &
  Facility Mgmt), OSCM (Supply Chain), ESCD (Safety & Security), EHRD (HR).
  Service catalog per queue; items can require department-head approval
  (conditional approvals — most items don't need one).
- **Priority = Impact × Urgency matrix** (ITIL, P1–P4) with per-queue SLA
  response/resolution targets. P1/P2 on 24/7 clock; P3/P4 pause outside
  Sun–Thu 08:00–16:00 (calendar is data, not code — Saudi holidays/Ramadan).
- **Projects:** SPMO-governed portfolio; any department runs projects with
  kanban boards (Backlog / To Do / In Progress / Review / Done). Tickets can be
  promoted to project tasks (unified work-item model).
- **Roles:** admin (owner), dept_head (approvals, own-dept visibility), agent
  (works a queue), staff (raises tickets, sees own). Department heads have a
  delegate concept for leave coverage (planned).
- **Departments:** 28 after dedupe — the owner's raw list had duplicate codes
  (OSPR ×2, OSCM ×2, EECO ×2); demo treats OSPR = Projects & Facility Mgmt,
  OSCM = Supply Chain (HR is a section within it), EECO = Chief Executive
  Office. **Pending owner confirmation**, as are full names for SISC and HHCD.
- **Notifications:** in-app table + bell; email dispatcher later wired behind
  the same table once Hostinger SMTP is confirmed.

## Working style (owner's explicit preferences)

- Verify, don't assume: check logs/output before diagnosing; ask for exact
  error text on bug reports; say plainly when a fix didn't work.
- Hosting-panel work gets first-time-user step-by-step guides with exact menu
  names, and screenshot checkpoints before proceeding.

## Dev commands

```
cd frontend && npm install && npm run dev   # local dev
cd frontend && npm run build                # production build (dist/)
```

Demo login: the login screen offers one-click persona sign-in (Admin, Dept
Head, Agent, Staff) — no real passwords in demo phase.
