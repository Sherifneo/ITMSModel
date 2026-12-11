# SBAHC PMTS — Business Model

What the system is and what it does today. This is the **current-state**
document — for the exact screen-by-screen feature inventory, see
`PMTS-Feature-Map.md`; for what's planned next, see `PMTS-Business-Plan.md`.

**How this file is maintained** (see also the instruction in `CLAUDE.md`):
- After every completed development session, add a one- or two-line bullet
  under **Shipped**, in the section for the area it touched (create a new
  section if none fits).
- High level only — no line numbers, no code. Deep technical detail belongs
  in code comments, migration files, or `DEPLOYMENT-LOG-UAT.md`.
- If a shipped feature is later removed/reversed, don't delete the line —
  ~~strike it through~~ with a one-line reason, so history survives.

---

## What the system is

Internal tool for Sultan Bin Abdulaziz Humanitarian City (SBAHC). Combines
an IT/multi-department service desk (ServiceNow-style) with project
management (Jira-style boards) in one app, role-based access. Internal
staff only — never public-facing.

- **Stack:** React 18 + Vite SPA frontend, Express + MySQL backend, custom
  "liquid glass" design system, bilingual EN/AR with full RTL.
- **Hosting today:** Hostinger shared hosting (UAT), Git-connected
  auto-deploy for both frontend (`deploy` branch) and backend (`main`).
- **Hard rules:** no PHI ever; UAT before production always; parameterized
  SQL only; utf8mb4 everywhere. Full detail in `CLAUDE.md`.

---

## Shipped

### Core platform
- Ticketing: multi-department service desk (EITD/OSPR/OSCM/ESCD/EHRD
  queues), ITIL priority matrix (Impact × Urgency → P1–P4), per-queue SLA
  response/resolution targets, business-hours-aware SLA clock.
- Ticket workflow depth: attachments (upload/download), comments,
  cross-department dependency linking, cross-department claims,
  reassignment requests with approval.
- Projects: kanban boards, tasks, milestones, documents, portfolio KPIs.
- Teams: create delivery teams, add/remove members, assign a team to a
  project.
- Approvals, notifications, audit log, read-only user directory.
- Auth: local scrypt password + hashed bearer sessions (real auth, not
  demo).

### Dashboards & reporting
- Dashboard (landing page): live open/at-risk/breached ticket counts,
  breakdowns by status/section/priority, 14-day ticket inflow trend.
- My Work: a second, consolidated nav item next to Dashboard — everything
  assigned to, requested by, owned by, or pending on the logged-in user
  (approvals, tickets, tasks, projects) in one place, instead of the two
  narrow, separate My Tickets/My Tasks widgets Dashboard had before.
- Reports page: SLA compliance trend, ticket volume by category/section,
  portfolio health, delay aging, per-user ticket/project rollups.
- KPIs page: separate portfolio-level KPI view with gradient hero header
  and clickable filter cards.

### Admin & catalog management
- Admin-editable Departments / Sections / Categories / Subcategories
  (soft-delete via `active`, no more static-file-only catalog).
- Admin-editable SLA matrix and Priority (Impact×Urgency) grid — genuinely
  backend-authoritative, drives real ticket due-date computation.
- Security tab: role-capability reference + role-edit access management.
- Admin user search.

### Escalation workflow
- Ticket SLA-breach escalation: lazy sweep (frontend-triggered, idempotent),
  no server-side scheduler needed.
- Multi-level ticket escalation: a breach now escalates through a
  configurable ladder (default Section Manager → Department Head → ICT
  Manager) instead of stopping at one level forever — advances to the
  next level if the current one sits open past its configured window.
  Admin-editable (Admin → SLA & Priority Matrix → Escalation Levels).
- Project escalation: assign / comment / resolve, with timestamps and
  resolved-by tracking (not just a raw open/closed flag).
- Automatic overdue-project escalation: a project whose Planned End date has
  passed while still open auto-escalates (same lazy-sweep pattern), tagged
  distinctly from manual escalations.
- Escalation Team: admin-managed roster (own Admin tab) that receives
  auto-escalation notifications, separate from the fixed manager list used
  for manual escalations.

### SLA
- Multi-state SLA (on track / at risk / breached / paused / completed),
  computed server-side — the single source of truth for the ticket list,
  detail view, and escalation sweep, replacing an earlier client-only
  heuristic that could disagree with what the backend actually escalated.
- SLA clock now pauses while a ticket is On Hold or Waiting on User, and
  resumes (crediting the paused time back) when it leaves that status —
  previously the countdown ran unconditionally even while a ticket was
  waiting on someone else.

### Project lifecycle
- Auto Kick-off milestone at project creation; auto Closure milestone when
  status becomes Completed.
- Project edit (priority/status/completion/owner/stakeholder/dates)
  restricted to the project's owner or admin — not a broad role list.
- Owner vs. Business department distinction on project creation;
  Stakeholder as a real employee picker (not free text).
- Planned Start and Planned End dates, both admin/owner-editable, surfaced
  on the project header.
- Ticket ↔ Project linking is now real in both directions: "Promote to
  Task" on a ticket creates a real project task (was a stub that just
  showed an error message); a project's board can raise a ticket directly
  ("Create Ticket"), automatically tagged back to that project. A linked
  ticket shows which project it's tied to.
- Project governance tracking: Risks, Issues, Actions, Decisions, and
  Change Requests, each as a panel on the project board (fully new — none
  of these existed before). Change Requests route through the existing
  Approvals inbox once submitted (same mechanism as ticket/task-review/
  cross-department-claim approvals), so approving/rejecting one behaves
  identically to every other approval type in the app.
- Phases / WBS: projects can now be broken into sequenced phases with
  planned dates and status; a task can optionally belong to a phase
  without losing its kanban status — the two are independent dimensions,
  not a replacement for the existing board columns.

### Task Management System (TMS)
- **New independent execution layer**: A full hierarchical task management system built to operate alongside the existing project Kanban. 
- **Workflows & Guards**: Enforces rigid statuses (Started ➔ In Progress ➔ Waiting ➔ Review ➔ Completed) with mandatory waiting reasons, review gating, and dependency guards (a task cannot progress if blocked).
- **Comprehensive Tracking**: Complete schema for primary/support assignees, dependencies, threaded comments, status history, and progress roll-ups from subtasks to parent tasks.
- **Dashboards**: Features a global TMS Dashboard, a My Tasks view, and a Manager View, fully integrated into the existing PMTS role structure and navigation.

### Ticket catalog
- Replaced placeholder ICT ticket categories with SBAHC's real IT Service &
  Technical Catalogue (IT Support, Ticketing, HIS/EMR, ERP, E-Services,
  Network, Application Development, Data Center, Backup & Recovery, IT
  Procurement, Licensing, Disaster Recovery, Vendor Management, Technology
  Planning) — with realistic dummy tickets seeded against them.
- Deliberately excluded from that catalog refresh: Office 365 collaboration
  tools, Active Directory / integration-heavy items, anything already
  covered under Security & Compliance.
- Added a distinct Cybersecurity (CYBER) ICT section, separate from IT
  Governance & Compliance — a starter service catalog (Security Incident,
  Phishing/Suspicious Email, Account Compromise, Security Access Review)
  and one demo agent.
- Fixed a real gap: an admin configuring a multi-step approval chain for a
  subcategory could previously set an arbitrary department for a step
  (only checked that the chosen approver belonged to whatever department
  was picked, not that the department matched the subcategory it was
  gating). The department is now always derived server-side from the
  subcategory's real ownership chain; the Admin UI no longer offers a
  department picker for chain steps, just an approver.
- Added Access Request as a third ticket type alongside Incident/Service
  Request (Problem/Change stay reserved, not implemented yet).
- Ticket creation now supports schema-driven, per-service extra fields —
  most subcategories still use the plain title+description form, but 5
  representative services (Printer, D365/ERP Finance, Wi-Fi, Furniture,
  HR Document) have their own field sets configured as a starting point.
  Answers are stored as JSON on the ticket and shown on its detail view.

### UX polish
- Notification bell dropdown stacking/visibility fix.
- KPIs page gradient hero header, sparkline trends + top-3 performers on
  ticket/project KPI cards, Portfolio Health donut panel.
- Clickable Portfolio KPI cards (In Progress / Delayed / Escalated / Breach
  / Overdue-auto-escalated) that filter the project list.
- Search boxes and icon-only CSV export buttons added to every data table
  app-wide (Admin, Reports, KPIs, Workforce).
- Ticket list shows who a pending-approval ticket is waiting on, directly
  in the row (no need to open the ticket).
- Admin Categories: Category 1 and Category 2 tables laid out side by
  side; clicking a Category 1 row filters Category 2 to its subcategories.
- Ticket timeline entries show the actor's name.
- New Ticket / ticket-detail attachment picker switched from a ref-driven
  `.click()` proxy to a native `label[for]` trigger — fixes a silent
  failure case where file selection didn't register on some browsers.
- Modal dialogs now portal to `document.body` — fixes the Change Priority
  modal (and any modal opened from the ticket-detail drawer) being clipped
  by the drawer's animated container.
- Mobile: sidebar navigation replaced with a hamburger-triggered dropdown
  menu (was a horizontal-scrolling strip); modal dialogs and the KPI hero
  band tuned for small screens.

### Workforce module
- Employee directory (Admin-only... restricted further, see below): search,
  filter by department/employee group, CSV export, refresh-from-source.
- Data source replaced mid-project: an initial D365-sample-shaped import
  (manager/reporting-line data, mostly-empty org attributes) was swapped
  for the real HR export (gender, department code+name, cost center,
  birth date, education, ID type/number, employee group, calendar) — the
  real export has no manager/reporting-line column, so the automatic
  "route to requester's manager" ticket-approval step was removed;
  approval chains now come entirely from admin-configured steps.
- Access restricted to a single named account (not a role) — the data is
  real employee PII (national IDs, birth dates) that no role, including
  admin, sees by default.
- ~~Real employee names/DOB/ID numbers~~ — anonymized on UAT (owner
  request, so the environment is safe for wider review): name_english/
  name_arabic (paired, mixed American/Indian identities), gender,
  birth_date (same day/month for every row, randomized year),
  education, identification_type/number, employee_group, empl_group,
  and calendar_id were all replaced with fake values via a one-off
  script (`backend/anonymize-workforce.js`, deterministic per
  personnel_number). `personnel_number` itself and department_code/
  department_name/cost_center were deliberately left real/unchanged,
  since every other table (Rota, ticket approvals) links by personnel
  number and those three fields are operational, not personal.

### Auth
- Login now requires a password (was email-only) — scrypt-hashed,
  verified server-side. Shared temporary password shown as a hint on the
  login screen; each account's password can be reset individually or
  all at once via SSH-run scripts.

### Rota (staff duty scheduling)
- New module, fully greenfield: a monthly employee × date grid for
  scheduling duties per department (and optionally section). No second
  employee master — every assignment resolves name/department live from
  the existing Workforce table by personnel number, and there's no
  standing "supervisor" role — whoever allocates a duty is just recorded
  on the assignment itself.
- Bulk allocation (select many employees, allocate one duty/date/
  location in one action), Copy Previous Month, a configurable
  rest-hours validation check, and draft → published status per month.
- Admin config for Duty Types (with color coding) and Locations.
- Attendance is provider-abstracted the same way Workforce's own D365
  sync is (a documented, not-yet-implemented boundary) — this pass
  records attendance manually and reconciles scheduled vs. actual hours
  per employee per month.
- "My Rota" — a new tile on the My Work page showing the logged-in
  user's own upcoming published duties.
- **Reworked for realistic hospital rostering** (owner feedback: the
  first pass was too basic): reusable, day-level rotating shift
  patterns — a supervisor builds a template once (each weekday of each
  week in a cycle can have its own duty/location/time, or be off) and
  applies it to selected employees from a start date for N cycles; the
  system generates every daily duty automatically, with a live preview
  (calculated end date, generated count, conflicts) before the apply is
  enabled, and conflicts block the whole run rather than partially
  applying. A hand-edited generated duty is flagged and preserved if
  its parent pattern run is later cancelled, unless explicitly
  confirmed.
- **Coverage / temporary duty**: any duty can be flagged as coverage for
  another employee, with a typed reason (leave/sick/training/
  secondment/etc.) plus free text — rendered distinctly on the grid, and
  reportable via a Coverage Summary panel (who's covering for whom).
- Scoped for this pass to Nursing Services (ONSD) and Medical Affairs
  (EMED) only, via one frontend constant — easy to widen later, no
  schema change. Demo data seeded for June + July 2026 in both
  departments: a real rotating-pattern example, a real coverage example,
  and a handful of ordinary duties, all using real Workforce employee
  records (no synthetic staff).
- **Usability follow-up round** (owner feedback after first review): a
  duration picker (4h/6h/8h/10h/12h/24h/custom) auto-fills end time from
  start time instead of requiring two manual time pickers; each pattern
  card now has its own "Apply" button in addition to the top-right
  bulk action; Select All / Clear controls on the employee list; a
  pill-style month stepper and a visual redesign (gradient hero band,
  colored pill duty chips, pattern day-strip cards) replacing the
  original plain-select toolbar. Three new views, reached via an
  in-page tab strip that shares the same department/month filter: a
  **Today Duty Dashboard** (who's on duty right now — a precise
  datetime-span check, so an overnight shift that started yesterday
  still counts), a full-page **Coverage Dashboard** (the existing
  Coverage Summary, always expanded instead of a collapsible panel),
  and a **Rota Report** (flat, searchable, CSV-exportable table of
  every duty in the selected scope, matching the export pattern already
  used across Admin/Reports/KPIs/Workforce). All built from data the
  existing endpoints already return — no new backend routes or schema
  changes for this round.
- **Second follow-up round**: an always-visible styled horizontal
  scrollbar plus paging arrows on the monthly grid (31 day-columns never
  fit on screen); a search box on the Today Duty Dashboard; the Rota
  Report gained a custom From/To date range (not locked to one calendar
  month); a new **Rota Dashboard** BI view (summary tiles, a staffing
  trend area chart, duty-type-mix donut, top-10-by-hours bar chart, and
  a coverage-duty trend), reusing the existing Recharts wrapper library
  already built for the KPIs page; and a Department + Section filter
  pair shared across every Rota tab — Section is informational only,
  since Workforce's HR-imported employee data has no section field to
  filter by, so it's honestly scoped to narrowing nothing yet rather
  than silently pretending to filter. One new backend route,
  `GET /rota/report`, added to serve arbitrary date ranges efficiently
  in one query (no schema change).
- **Third follow-up round**: real employee names/DOB/ID/gender/etc. in
  Workforce were replaced with fake identities (a script, not a
  migration — see Workforce section below) so the UAT environment is
  safe for wider review. BI Dashboard summary tiles got real labels and
  context captions (they previously showed bare unexplained numbers)
  and a visual pass — gradient hero header, per-metric colored stat
  tiles, bigger/regrouped charts. Rota Report gained an employee filter
  with a total-hours summary callout. New **Rota Summary** tab: an
  employee × day matrix for a custom date range — one column per day,
  each cell the summed hours worked that day, a Total column per
  employee — for a "who worked how many hours on which day" management
  view, distinct from Rota Report's flat per-duty audit log. Both new
  report views are built from the same `GET /rota/report` data as the
  BI Dashboard — no additional backend routes.
- **Fourth follow-up round**: editing or cancelling a duty on an
  already-**published** rota month now requires one-click manager
  approval before it takes effect, reusing the existing Approvals inbox
  mechanism already used for tickets/tasks/change-requests (a new
  `rota_edit` approval kind, migration 030) rather than a separate
  workflow — draft-month edits and admin actions stay instant, matching
  the app's existing convention that admin bypasses most role/workflow
  gates. Fixed a real display bug: the covered employee on a coverage
  duty showed a raw personnel number instead of their name outside the
  Coverage Dashboard (the month-grid endpoint never joined Workforce for
  that field — now it does). Coverage Dashboard gained a From/To date
  range filter; the Grid tab's duplicate inline Coverage Summary panel
  was removed now that the dedicated tab covers it. The employee-select
  → allocate flow now uses an explicit "Assign Duty" button opening a
  calendar-picker modal instead of a bare inline date input.
- **Fifth follow-up round**: every Rota report/dashboard tab (Today,
  Rota Report, Rota Summary, Rota Dashboard) now carries its own
  independent Department filter instead of silently inheriting the
  Grid tab's — Today previously reused the Grid tab's already-loaded
  month data, so it now does its own month/department fetch to make its
  filter real rather than cosmetic. Scroll navigation on the Grid and
  Rota Summary tables was widened (jump-to-start / page / jump-to-end,
  page distance scaled to the visible width) and their scroll controls
  moved above the table so they're reachable without scrolling the page
  first. Fixed a real hours-accounting bug: an overnight duty spanning
  midnight had its full duration attributed to its start date only
  (e.g. an 18:00–06:00 duty showed 12h on day one and nothing on day
  two) in Rota Summary and the BI Dashboard's staffing trend — both now
  split an overnight duty's hours proportionally across the actual
  calendar days it spans. `rota_date` itself (the stored DB column) is
  unchanged, since other features key off its existing start-date
  convention; the split is display-layer only, computed client-side
  from each duty's real start/end timestamps.

### Assets, Configuration Items & Knowledge Base
- New, fully greenfield: Assets (tag/type/manufacturer/model/serial/
  location/status) and Configuration Items (name/type/status), each
  with admin CRUD under a new Admin tab. A ticket can optionally link
  one asset and/or one CI at creation — purely informational, no
  approval or department gating tied to it.
- Knowledge Base: admin-authored articles (title EN/AR, symptoms,
  resolution, workaround, linked service subcategory, draft/published/
  archived). Ticket creation shows a simple subcategory-match
  suggestion list — no search infrastructure, matching the project's
  demo scope.
