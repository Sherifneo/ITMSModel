# SBAHC PMTS — Feature Map

Mirrors the app's real left-navigation sequence exactly, in the same order
a logged-in user sees it, numbered so nested features are traceable to
their parent screen (e.g. `3. Tickets` → `3.1 New Ticket` → `3.1.1` one of
its fields). This is a **structural inventory**, not a plan — it only
describes what exists today. New/planned work belongs in
`PMTS-Business-Plan.md`, not here.

**How this file is maintained** (see also the instruction in `CLAUDE.md`):
- When a new screen, tab, or nav item ships, add it in its real position in
  the numbering — renumber siblings if it lands in the middle, don't just
  append to the end.
- When a feature is removed, don't delete the line — ~~strike it through~~
  with a one-line reason.
- Keep each line to a feature name + a few words of what it does — this is
  a map, not a spec. Field-by-field form detail is fine at the deepest
  nesting level (e.g. `2.1.1`), but don't go deeper than that.
- Role gates (who can see/do a thing) are worth a one-line note next to the
  feature — they're structural, not incidental.

Cross-cutting UI present on every screen (not renumbered per-screen):
top bar (page title, language toggle EN/AR, theme toggle, notification bell
with unread badge, user chip, sign out); on mobile, a hamburger menu button
replaces the sidebar with a dropdown; login screen (persona quick-fill of
email, manual email + password sign-in, default-password hint, pre-nav).

---

## 1. Dashboard
Landing page after login. No role gate — every user sees it.

### 1.1 KPI row
- 1.1.1 Open Tickets (count → links to Tickets)
- 1.1.2 SLA At Risk (count + breached sub-count)
- 1.1.3 Pending Approvals (count → links to Approvals)
- 1.1.4 Active Projects (count + delayed sub-count → links to Projects)
- 1.1.5 Escalated (open project-escalation count → links to Projects)
- 1.1.6 Overdue (overdue task count across projects → links to Projects)

### 1.2 Widget grid
- 1.2.1 Tickets Created — 14-day inflow trend chart
- 1.2.2 Tickets by Status — donut chart
- 1.2.3 Tickets by Section — horizontal bar chart
- 1.2.4 Priority — stacked bar, incidents vs. requests per P1–P4
- 1.2.5 Portfolio Health — donut (green/amber/red/grey)
- 1.2.6 Portfolio — top 6 active projects, progress bars
- 1.2.7 My Open Tickets — up to 6, plus a My Tasks sub-list
- 1.2.8 Recent Activity — last 7 notifications, plus an Escalation Log sub-list

### 1.3 Footer
- 1.3.1 Link to Reports for full SLA compliance numbers

---

## 2. My Work
No role gate. Consolidated daily working area — everything assigned to,
requested by, owned by, or pending on the logged-in user, in one place.

### 2.1 Sections
- 2.1.1 My Approvals — reuses the Approvals inbox card, filtered to items pending on this user
- 2.1.2 My Tickets — open tickets this user requested or is assigned to
- 2.1.3 My Tasks — open project tasks assigned to this user, overdue flag, link to project
- 2.1.4 My Projects — projects this user owns or whose team they're a member of
- 2.1.5 My Rota — this user's own upcoming published duty assignments (see 7.10)

---

## 3. Tickets
Multi-department service desk. Row visibility is server-scoped by role
(staff → own tickets, dept_head → own department, agent → own section).

### 3.1 New Ticket
- 3.1.1 Request Type (Service Request / Incident / Access Request toggle) — Problem/Change reserved, not yet implemented
- 3.1.2 Category 1 (top-level service category)
- 3.1.3 Category 2 / Subcategory (dependent on 3.1.2)
- 3.1.4 Derived Section (read-only, from category mapping)
- 3.1.5 Approval preview (shown if subcategory requires approval — resolves the same approver order the backend uses; shows step count for multi-step chains)
- 3.1.6 Subject / Description
- 3.1.6.1 Dynamic service fields — schema-driven, per-subcategory extra fields (e.g. Printer: Location/Printer/Asset/Problem; D365 Finance: Module/Company/Screen/Error; Wi-Fi: Building/Floor/Device/SSID; Furniture: Type/Quantity/Required Date; HR Document: Document Type/Purpose); most subcategories define none and the form stays plain title+description
- 3.1.6.2 Suggested Knowledge Base articles — simple subcategory-code match against published KB articles, shown inline once a match exists
- 3.1.7 Link Asset / Link Configuration Item (optional dropdowns, informational only — no ownership or department gate)
- 3.1.8 Priority (role-gated: staff locked to P3; managers get P2–P4; admin gets P1–P4)
- 3.1.9 Attachments (multi-file, uploaded after ticket creation)

### 3.2 List / Filter
- 3.2.1 Search (number, title)
- 3.2.2 Filter by Category / Status / Priority
- 3.2.3 Export CSV (icon-only download button)
- 3.2.4 Ticket table (subject, section, priority, status, SLA due, assignee, created)
- 3.2.5 Pending-approval status line — shows who a `pending_approval` ticket is waiting on, directly in the list row

### 3.3 Ticket Detail
- 3.3.1 Header (number, type, priority, status, SLA badges)
- 3.3.2 Requester / department / category info panel
- 3.3.2.1 Dynamic service field answers (if the subcategory defines any — see 3.1.6.1)
- 3.3.2.2 Linked asset / configuration item chips (if selected at creation — see 3.1.7)
- 3.3.3 Assignee / SLA due dates panel
- 3.3.4 Approval status (if applicable) — multi-step chain progress (step X of Y)
- 3.3.5 Dependency Log panel — raise/assign/comment/resolve sub-records on the ticket itself (escalation-style), not a separate child ticket
- 3.3.6 Cross-department Claim panel (approve/decline)
- 3.3.7 Reassignment panel (approve/decline)
- 3.3.8 Worker actions — role/section gated: Assign to Me, Request Reassign, Start Work, Waiting on User, Put On Hold, Resolve, Reopen, Close, Promote to Task, Link Dependency
- 3.3.9 Claim Ticket (cross-department, non-admin only)
- 3.3.10 Change Priority (admin/ict_manager/section_manager/dept_head only) — requires a reason
- 3.3.11 Link Dependency modal — target department/section, note, optional assignee
- 3.3.12 Promote to Task modal — creates a real project task from the ticket (backlog column, same title/description/assignee), sets the ticket's project link both ways; a linked ticket shows "🔗 Linked to project" instead of the promote action
- 3.3.13 Attachments — upload/download, inline preview for images/PDFs
- 3.3.14 History / Timeline log — actor name shown on each entry
- 3.3.15 Comments thread

---

## 4. Approvals
Role-gated: admin, dept_head, ict_manager, section_manager. Badge shows
pending count.

### 4.1 Approvals Inbox
- 4.1.1 Pending approval card — ticket detail, cross-department claim note if applicable, requester info
- 4.1.2 Approve / Reject actions
- 4.1.3 Handles six approval kinds: ticket, reassignment, task_review, dept_claim, change_request, and rota_edit (see 7.2.6) — each kind gets its own card layout

---

## 5. Projects
No role gate on the nav link; management actions are owner/admin-gated.

### 5.1 Portfolio (list view)
- 5.1.1 KPI/stat cards (clickable filters): Total, In Progress, Delayed, Escalated, Breach, Overdue-Auto-Escalated, Completed
- 5.1.2 Filter bar: Department, Program, Status, Priority, Delayed-only toggle, Export CSV
- 5.1.3 New Project (gated: admin/dept_head/ict_manager/section_manager)
  - 5.1.3.1 Name (EN/AR), Description
  - 5.1.3.2 Owner Department / Business Department
  - 5.1.3.3 Project Manager (owner)
  - 5.1.3.4 Stakeholder (employee picker, filtered to Business Department)
  - 5.1.3.5 Team (optional), Program, Priority
  - 5.1.3.6 Planned Start / Planned End
  - 5.1.3.7 Documents (multi-file, uploaded after creation)
- 5.1.4 Project cards grid
- 5.1.5 Delay Aging chart
- 5.1.6 Escalation Log (all open escalations across the portfolio)

### 5.2 Project Board (per-project detail)
- 5.2.1 Header (name, badges, owner/stakeholder/completion/date range)
- 5.2.2 Edit Project — gated to project owner or admin: Priority, Status, Completion %, Owner, Planned Start/End, Stakeholder
- 5.2.3 Escalate — gated to admin/dept_head/agent, not-completed projects: reason, email to/cc, assign-to
- 5.2.4 Add Task — title, description, estimate (days/hours), due date, assignee, phase (optional)
- 5.2.4.1 Create Ticket — raises a real ticket through the normal New Ticket flow, tagged back to this project
- 5.2.5 Timeline — milestones + dated tasks, Compact/Detailed views, status filter, date range filter
- 5.2.6 Escalation Log (per-project) — assign, comment, resolve; auto-escalation badge distinct from manual
- 5.2.7 Kanban board — backlog / to do / in progress / review / done, drag-and-drop, done column locked; a phase-assigned task shows its phase as a chip on the card
  - 5.2.7.1 Task Detail — status, assignee, estimate, due date, source-ticket link, phase (changeable)
  - 5.2.7.2 Reassign Task
  - 5.2.7.3 Approve Task (review column only, admin or designated workflow approver)
  - 5.2.7.4 Task comment thread
- 5.2.8 Documents — upload/download, access gated by ownership/team membership/governance role
- 5.2.9 Risks — probability/impact, owner, mitigation/contingency, mark mitigated/close (owner/admin only)
- 5.2.10 Issues — severity, owner, due date, resolve (owner/admin only)
- 5.2.11 Actions — priority, owner, due date, source (meeting/risk/issue/decision), mark done (owner/admin only)
- 5.2.12 Decisions — decision maker, date, rationale (owner/admin only to add)
- 5.2.13 Change Requests — scope/schedule/cost impact, submit for approval (routes through Approvals, same as ticket/task-review/dept-claim), mark implemented once approved
- 5.2.14 Phases / WBS — sequenced phases with planned dates and status, task count per phase, add/start/complete/remove (owner/admin only); a task keeps its kanban status independently of its phase

---

## 6. Teams
No role gate on the nav link; management actions gated to admin/dept_head/ict_manager/section_manager.

### 6.1 Teams grid
- 6.1.1 New Team — name (EN/AR), department, member multi-select
- 6.1.2 Team cards — name, department, member count, project count
- 6.1.3 Add / Remove Member (management roles only)

---

## 7. Tasks
No role gate on the nav link. Fully featured Task Management System module that functions as an independent execution layer alongside the project kanban.

### 7.1 Dashboard
- 7.1.1 KPI cards (Total, Started, In Progress, Waiting, Completed, Overdue)

### 7.2 My Tasks
- 7.2.1 Data table of tasks where `assigned_user` matches the logged-in user

### 7.3 Manager View
- 7.3.1 Data table of tasks where `manager_id` matches the logged-in user

### 7.4 Task Detail
- 7.4.1 Header (Task Number, Status, Priority, Project, Manager, Due Date, Progress bar)
- 7.4.2 Visual workflow indicator (Started ➔ In Progress ➔ Waiting ➔ Review ➔ Completed), with guarded transitions
- 7.4.3 Dependencies panel (Shows blocked tasks and their statuses)
- 7.4.4 Subtasks panel (Shows child tasks, progress, and statuses)

---

## 8. Rota
Staff duty scheduling. No second employee master — every assignment
resolves display data live from Workforce (`workforce_employees`) by
personnel number. Scoped for now to Nursing Services (ONSD) and Medical
Affairs (EMED) only via a local frontend constant (`ROTA_DEPARTMENTS`)
— the global department directory and every other page are unaffected;
widening later is a one-line change, no migration. Nav link visible to
all; allocation/publish/pattern-apply/config actions gated to
admin/dept_head/section_manager.

### 7.1 View Tabs
Six sub-views, switched via an in-page tab strip: Grid (default), Today, Coverage Dashboard, Rota Report, Rota Summary, Rota Dashboard (BI). Each tab carries its own independent Department filter (defaulted from the Grid tab's selection, but changeable per tab) — Section stays informational only everywhere, per 7.2.1.

### 7.2 Monthly Grid
- 7.2.1 Department (Nursing/Medical Affairs only) filter, plus a Section filter — informational only for now: Workforce employee data has no section field, so this can't narrow the employee list, only hinted via tooltip; Month/Year filters with a pill-style month stepper (‹ Month Year ›)
- 7.2.2 Employee × Date grid — sticky employee column, duty chips per cell (color-coded by duty type, pill-shaped); always-visible styled horizontal scrollbar plus jump-to-start/page-back/page-forward/jump-to-end buttons (page distance scales to the visible width), since a full month rarely fits on screen
- 7.2.3 Select All / Clear controls above the employee list (management roles only)
- 7.2.4 Multi-select employees → "Assign Duty" button opens a calendar-picker modal for the target date, then proceeds into the allocation modal (type, start time + duration picker [4h/6h/8h/10h/12h/24h/custom] that auto-fills end time — or manual end time, location, notes)
- 7.2.5 Click a duty chip → detail view (duty type, date, time, hours, pattern source if any, manual-override flag, coverage info); cancel from there (management roles only)
- 7.2.6 Cancelling/editing a duty on a **published** month requires one-click manager approval before it takes effect (routed through the same Approvals inbox used for tickets/tasks/change-requests) — draft-month edits and admin actions stay instant
- 7.2.7 Copy Previous Month (shifts prior month's assignments forward by the calendar gap)
- 7.2.8 Validate — overlap + configurable rest-hours-between-duties check, shown inline
- 7.2.9 Publish (draft → published; only published months appear in My Rota — and triggers the approval-gate above for any later edits)

### 7.3 Rotating Shift Patterns
- 7.3.1 Patterns panel — lists reusable day-level rotation templates with a compact per-week day strip; each pattern card has its own "Apply" button (enabled once employees are selected on the grid, with an inline hint otherwise) alongside the top-right "Apply to Selected"
- 7.3.2 Apply Pattern — pick a pattern, start date, number of cycles; live preview (calculated end date, generated duty count, conflicts) before Apply is enabled — no partial application, conflicts block the whole run
- 7.3.3 A hand-edited generated duty is flagged "manually edited" and is preserved (not silently reverted) if its parent pattern run is later cancelled, unless explicitly confirmed
- 7.3.4 Admin: Pattern builder — name (EN/AR), department, cycle length, then a per-week, per-weekday (Mon–Sun) editor: each day gets its own duty type/location/start/end time, or OFF; add/remove weeks (admin only)

### 7.4 Coverage / Temporary Duty
- 7.4.1 "This is a coverage/temporary duty" toggle on the allocation modal — covered employee (Nursing/Medical Affairs), a typed reason (Annual Leave / Sick Leave / Training / Secondment / Off Duty / Temporary Reassignment / Other), plus free-text reason and notes
- 7.4.2 Coverage duties render with a distinct dashed-border chip marker on the grid, resolved to the covered employee's real name (not a raw personnel number) both in the chip tooltip and the duty detail popup
- 7.4.3 Coverage Dashboard (dedicated tab) — totals, breakdown by reason type, filterable From/To date range, list of who is covering for whom

### 7.5 Today Duty Dashboard
- 7.5.1 Own Department filter (independent fetch, not inherited from the Grid tab)
- 7.5.2 Employees currently on duty (precise start/end datetime span includes "now," not just calendar-date match — so an overnight shift that started yesterday still shows), grouped by duty type, with location and coverage flag per row
- 7.5.3 Search box to find a specific employee in the on-duty list

### 7.6 Rota Report
- 7.6.1 Flat, searchable table of every duty in a custom From/To date range (not limited to one calendar month) for the selected department — employee, date, duty type, start/end time, hours, location, coverage flag — with icon-only CSV export (same pattern as Admin/Reports/KPIs/Workforce)
- 7.6.2 Employee filter — narrows the table to one person and shows a summary callout (total scheduled hours, assignment count, active date range)

### 7.7 Rota Summary
- 7.7.1 Employee × Day matrix for a custom From/To date range (own Department filter) — one column per calendar day (capped at ~186 days), each cell the summed scheduled hours for that employee that day; an overnight duty spanning midnight is split proportionally across the two calendar days it actually covers (not attributed entirely to its start date), plus a sticky Total column per employee and a grand-total tag
- 7.7.2 Search by employee name; icon-only CSV export matching the on-screen matrix exactly; jump-to-start/page/jump-to-end scroll controls above the matrix

### 7.8 Rota Dashboard (BI)
- 7.8.1 Custom From/To date range, shared query shape with Rota Report/Rota Summary
- 7.8.2 Summary tiles (gradient-accented, one color per metric): distinct employees, total duties, average duties/day, total scheduled hours
- 7.8.3 Staffing trend (scheduled hours per day, area chart)
- 7.8.4 Duty type mix (donut chart)
- 7.8.5 Top 10 employees by scheduled hours (horizontal bar chart)
- 7.8.6 Coverage duty trend over time (area chart)

### 7.9 Admin: Rota Config
- 7.9.1 Duty Types — code, name (EN/AR), color, default start/end time; add/edit (admin only)
- 7.9.2 Locations — name (EN/AR), department; add/edit (admin only)
- 7.9.3 Patterns — see 7.3.4

### 7.10 My Rota (My Work tile)
- 7.10.1 Logged-in user's own upcoming published duties (resolved via their personnel number), duty type, date, time range

## 8. Workforce
Nav link and route both restricted to a single named account
(`admin.owner@example.com`) — not a role gate, since the data is real
employee PII (national ID numbers, birth dates) that no role, including
plain admin, sees by default. Backend enforces this independently
(`requireWorkforceAccess`); the frontend guard is convenience only.

### 8.1 Employee Directory
- 8.1.1 Search (personnel number, name EN/AR, identification number, cost center, department code/name)
- 8.1.2 Filter by Department (real, populated from the data) and Employee Group (Employee / Non-Employee)
- 8.1.3 Employee table — personnel number, name EN/AR, gender, department code, department name, cost center, birth date, education, identification type/number, employee group, empl group, calendar
- 8.1.4 Row click → detail modal (same fields as the table)
- 8.1.5 Export CSV (icon-only, current page)
- 8.1.6 Refresh Workforce (admin action, re-imports from the source file — no manager/reporting-line data in the current source)

---

## 9. Reports
No role gate on the nav link (data itself is server-scoped). Single view
with a period filter.

### 9.1 Period filter
- 9.1.1 Last 30 / 90 / 180 / 365 days

### 9.2 KPI cards
- 9.2.1 Compliance Rate %
- 9.2.2 Response Rate %
- 9.2.3 Breached Count
- 9.2.4 Tickets Created (period total)

### 9.3 Panels
- 9.3.1 SLA compliance trend (line chart)
- 9.3.2 SLA compliance by Priority
- 9.3.3 Volume by Category
- 9.3.4 Volume by Section
- 9.3.5 Tickets Created over time (incidents vs. requests)
- 9.3.6 Portfolio health donut
- 9.3.7 By Department table (total/delayed/avg completion) — icon-only export
- 9.3.8 Delay Aging chart

---

## 10. KPIs
Role-gated: admin, auditor, ict_manager, section_manager, dept_head, agent
(staff excluded).

### 10.1 Overview
- 10.1.1 Gradient hero header (icon, title, subtitle)
- 10.1.2 Tickets KPI card (resolved count, closed/contributors/unassigned sub-stats, sparkline trend, top-3 performers)
- 10.1.3 Projects KPI card (tasks done, overdue/contributors/unassigned sub-stats, sparkline trend, top-3 performers)
- 10.1.4 Portfolio Health donut panel

### 10.2 Tickets Detail
- 10.2.1 Period filter (preset ranges or custom From/To)
- 10.2.2 Per-user bar chart (top 10 by resolved count)
- 10.2.3 Per-user table — assigned/resolved/closed/open, SLA %, avg resolution hours — icon-only export

### 10.3 Projects Detail
- 10.3.1 Period filter (same as 9.2.1)
- 10.3.2 Per-user bar chart (top 10 by tasks done)
- 10.3.3 Per-user table — tasks assigned/done/open/overdue, projects involved/owned, completion rate % — icon-only export

---

## 11. Administration
Hard-gated: admin only (both the nav link and the route).

### 11.1 Users
- 11.1.1 Search (name, email, personnel number, title, department, section, role)
- 11.1.2 User table (personnel number, name/title, email, role, department, section) — icon-only export
- 11.1.3 Edit User — personnel number, title (EN/AR), department, section, role (cannot change own role)

### 11.2 Security
- 11.2.1 Role capability reference — click a role, see what it grants
- 11.2.2 User search + table with "Edit Access" (same edit modal as 10.1.3) — icon-only export

### 11.3 Escalation Team
- 11.3.1 Member table (name, email, department, role) with Remove — icon-only export
- 11.3.2 Add Member (employee picker, admin only)

### 11.4 Departments
- 11.4.1 Departments table — code, name (EN/AR), active, add/edit — icon-only export
- 11.4.2 Sections table — code, name, parent department, active, add/edit — icon-only export

### 11.5 Categories
- 11.5.1 Category 1 (top-level) table — code, name+icon, section, active, search, click-to-filter Category 2, add/edit, icon-only export
- 11.5.2 Category 2 (subcategories) table — code, parent category, name, requires-approval flag, active, search, add/edit, icon-only export
  - 10.5.2.1 Edit Subcategory → Approval chain panel — admin-configured named approvers in order, add/remove step. Department for each step is derived from the subcategory's own owning department (category → section → department), not a free admin pick — the picker only shows an approver, filtered to that department

### 11.6 SLA & Priority Matrix
- 11.6.1 Priority Matrix grid — Impact × Urgency → P1–P4, inline edit
- 11.6.2 SLA table — response/resolution hours per priority, 24/7 vs. business-hours clock, edit
- 11.6.3 Escalation Levels table — role + hours-before-next-level per level, edit (admin only)

### 11.7 Assets / CIs / KB
- 11.7.1 Assets sub-tab — asset tag, type, manufacturer/model/serial, location, status; add/edit (admin only)
- 11.7.2 Configuration Items sub-tab — name, type, status; add/edit (admin only)
- 11.7.3 Knowledge Base sub-tab — title (EN/AR), linked subcategory, symptoms/resolution/workaround, draft/published/archived; add/edit (admin only)
