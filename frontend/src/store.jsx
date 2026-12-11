import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { t } from './i18n.js';
import { api, setAuthToken } from './api.js';
import {
  setUserDirectory, setDepartmentDirectory, setSectionDirectory, setCategoryDirectory,
  setSlaDirectory, setPriorityMatrixDirectory,
} from './data.js';

const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);

const TOKEN_KEY = 'sbahc_pmts_token';
const USER_KEY = 'sbahc_pmts_user';
const THEME_KEY = 'sbahc_pmts_theme';

// --- shape adapters: backend rows (snake_case, en/ar columns) -> the {en,ar}
// nested shape the existing UI components already expect. Keeps every page
// component unchanged while the data source moves from memory to the API.
function adaptTicket(row) {
  return {
    id: row.id, number: row.number, requestType: row.request_type,
    cat1: row.category_code, cat2: row.subcategory_code, section: row.section_code,
    title: { en: row.title, ar: row.title }, desc: { en: row.description, ar: row.description },
    customFields: row.custom_fields || null,
    assetId: row.asset_id || null, assetTag: row.asset_tag || null,
    ciId: row.ci_id || null, ciName: row.ci_name || null,
    requester: row.requester_id, dept: row.dept_code, priority: row.priority,
    status: row.status, assignee: row.assignee_id,
    createdAt: row.created_at, respDue: row.response_due, resDue: row.resolution_due,
    // Server-computed, pause-aware multi-state SLA (on_track/at_risk/
    // breached/paused/completed) — the single source of truth; slaState()
    // below reads these instead of recomputing its own heuristic.
    slaResponseState: row.sla_response_state || null, slaResolutionState: row.sla_resolution_state || null,
    linkedProject: row.linked_project_id, parentTicketId: row.parent_ticket_id,
    // List-view-only: who the currently-active approval step is waiting on,
    // so a requester can see who to coordinate with without opening the
    // ticket. The full ordered chain is only in getTicketDetail's response.
    pendingApproverName: row.pending_approver_name || null,
    approval: null, reassign: null, claim: null, children: [], escalation: null,
    comments: [], attachments: [], history: [],
  };
}
function adaptComment(c) { return { by: c.author_id, at: c.created_at, internal: !!c.internal, text: { en: c.body, ar: c.body } }; }
function adaptHistory(h) {
  return {
    at: h.created_at, by: h.actor_id, byName: h.actor_name,
    text: { en: h.detail ? `${h.event}: ${h.detail}` : h.event, ar: h.detail ? `${h.event}: ${h.detail}` : h.event },
  };
}
function adaptApproval(a) {
  return {
    required: true, approver: a.approver_id, state: a.state, at: a.decided_at,
    by: a.state !== 'pending' ? a.approver_id : null, id: a.id,
    sequenceOrder: a.sequence_order, stepDeptCode: a.step_dept_code,
  };
}

function adaptProject(row) {
  return {
    id: row.id, legacy: row.legacy_no, code: row.code,
    name: { en: row.name_en, ar: row.name_ar }, dept: row.dept_code,
    program: row.program, owner: row.owner_id, stakeholder: row.stakeholder,
    // Real team FK when present; the free-text team_note remains the fallback
    // for the originally seeded rows.
    teamId: row.team_id,
    team: row.team_name_en ? { en: row.team_name_en, ar: row.team_name_ar } : null,
    teamNote: row.team_note,
    description: row.description,
    overdueTasks: Number(row.overdue_tasks || 0),
    status: row.status, level: row.stage, completion: row.completion, priority: row.priority,
    delayed: !!row.is_delayed,
    delayReason: row.delay_reason_en ? { en: row.delay_reason_en, ar: row.delay_reason_ar } : null,
    start: row.planned_start, end: row.planned_end, tasks: [], ms: [], escalations: [], documents: [],
    risks: [], issues: [], actions: [], decisions: [], changes: [], phases: [],
  };
}
function adaptPhase(p) {
  return {
    id: p.id, name: { en: p.name_en, ar: p.name_ar }, sequence: p.sequence,
    start: p.planned_start, end: p.planned_end, status: p.status,
  };
}
function adaptRisk(r) {
  return {
    id: r.id, title: r.title, description: r.description, probability: r.probability, impact: r.impact,
    owner: r.owner_id, mitigation: r.mitigation, contingency: r.contingency, status: r.status, at: r.created_at,
  };
}
function adaptIssue(i) {
  return {
    id: i.id, title: i.title, description: i.description, severity: i.severity, impact: i.impact,
    owner: i.owner_id, due: i.due_date, status: i.status, resolution: i.resolution,
    relatedRiskId: i.related_risk_id, at: i.created_at, resolvedAt: i.resolved_at,
  };
}
function adaptAction(a) {
  return {
    id: a.id, action: a.action, owner: a.owner_id, due: a.due_date, priority: a.priority, status: a.status,
    sourceKind: a.source_kind, sourceId: a.source_id, at: a.created_at, completedAt: a.completed_at,
  };
}
function adaptDecision(d) {
  return {
    id: d.id, decision: d.decision, decidedOn: d.decided_on, maker: d.decision_maker_id,
    rationale: d.rationale, impact: d.impact, relatedIssueId: d.related_issue_id, at: d.created_at,
  };
}
function adaptChangeRequest(c) {
  return {
    id: c.id, title: c.title, description: c.description, reason: c.reason,
    scopeImpact: c.scope_impact, scheduleImpact: c.schedule_impact, costImpact: c.cost_impact,
    resourceImpact: c.resource_impact, riskImpact: c.risk_impact, recommendation: c.recommendation,
    status: c.status, requestedBy: c.requested_by, at: c.created_at, implementedAt: c.implemented_at,
    approvalState: c.approval_state, approvalId: c.approval_id,
  };
}
function adaptProjectDocument(d) {
  return { id: d.id, name: d.file_name, size: d.size_bytes, type: d.mime_type, by: d.uploader_id, at: d.created_at };
}
function adaptTask(t) {
  // Comments now arrive with the project detail payload (GET /projects/:id);
  // before that they were written but never read back, so the thread always
  // rendered empty.
  const comments = (t.comments || []).map(adaptComment);
  return {
    id: t.id, col: t.col, assignee: t.assignee_id, phaseId: t.phase_id,
    title: { en: t.title_en, ar: t.title_ar },
    description: t.description,
    est: t.est_days, estHours: t.est_hours, due: t.due_date, fromTicket: t.from_ticket,
    approvedBy: t.approved_by, approvedAt: t.approved_at,
    // Server-computed (due_date < today AND col <> 'done') — never a stored
    // column, so a slipped date can't silently rewrite someone's board.
    overdue: !!Number(t.is_overdue),
    comments, commentCount: t.comment_count ?? comments.length,
  };
}
function adaptTeam(row) {
  return {
    id: row.id, name: { en: row.name_en, ar: row.name_ar },
    dept: row.dept_code, projectCount: Number(row.project_count || 0),
    members: (row.members || []).map((m) => ({
      id: m.user_id, name: { en: m.name_en, ar: m.name_ar },
      role: m.role, roleInTeam: m.role_in_team, dept: m.dept_code, section: m.section_code,
    })),
  };
}
function adaptMilestone(m) { return { en: m.name_en, ar: m.name_ar, date: m.planned_date, st: m.status }; }
function adaptEscalation(e) {
  return {
    id: e.id, by: e.raised_by, at: e.created_at, state: e.state, to: e.email_to, cc: e.email_cc,
    reason: { en: e.reason, ar: e.reason }, assignedTo: e.assigned_to,
    resolvedAt: e.resolved_at, resolvedBy: e.resolved_by, trigger: e.trigger_type || 'manual',
    comments: (e.comments || []).map(adaptComment),
  };
}
// Same shape/workflow as adaptEscalation, but scoped to a ticket rather
// than a project — see ticket_dependencies (migration 015).
function adaptDependency(d) {
  return {
    id: d.id, by: d.raised_by, at: d.created_at, state: d.state,
    deptCode: d.dept_code, sectionCode: d.section_code,
    note: { en: d.note, ar: d.note }, assignedTo: d.assigned_to,
    resolvedAt: d.resolved_at, resolvedBy: d.resolved_by,
    comments: (d.comments || []).map(adaptComment),
  };
}

export function StoreProvider({ children }) {
  const [lang, setLang] = useState('en');
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);
  const [tickets, setTickets] = useState([]);
  const [projects, setProjects] = useState([]);
  const [notifs, setNotifs] = useState([]);
  const [directory, setDirectory] = useState([]);
  // Raw (including inactive) catalog rows for the Admin > Departments/
  // Categories editing tables — separate from the filtered, active-only
  // module bindings (DEPARTMENTS/SECTIONS/CATEGORIES in data.js) that every
  // other page reads, so an admin can see and reactivate a deactivated row.
  const [deptsRaw, setDeptsRaw] = useState([]);
  const [sectionsRaw, setSectionsRaw] = useState([]);
  const [categoriesRaw, setCategoriesRaw] = useState([]);
  const [subcategoriesRaw, setSubcategoriesRaw] = useState([]);
  const [slaRaw, setSlaRaw] = useState([]);
  const [priorityMatrixRaw, setPriorityMatrixRaw] = useState([]);
  const [escalationLevelsRaw, setEscalationLevelsRaw] = useState([]);
  const [approvals, setApprovals] = useState([]);
  const [teams, setTeams] = useState([]);
  const [escalationTeam, setEscalationTeam] = useState([]);
  const [assets, setAssets] = useState([]);
  const [configurationItems, setConfigurationItems] = useState([]);
  const [kbArticles, setKbArticles] = useState([]);
  const [rotaDutyTypes, setRotaDutyTypes] = useState([]);
  const [rotaLocations, setRotaLocations] = useState([]);
  const [myRota, setMyRota] = useState([]);
  const [rotaPatterns, setRotaPatterns] = useState([]);
  const [error, setError] = useState(null);
  // Theme is applied to the document root so the whole app — not just the
  // dashboard — follows the choice. Persisted across sessions.
  const [theme, setThemeState] = useState(() => localStorage.getItem(THEME_KEY) || 'light');

  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.documentElement.lang = lang;
  document.documentElement.dataset.theme = theme;
  const tr = (key) => t(key, lang);
  const setTheme = (next) => { localStorage.setItem(THEME_KEY, next); setThemeState(next); };
  const toggleTheme = () => setTheme(theme === 'dark' ? 'light' : 'dark');

  const refreshTickets = useCallback(async () => {
    const { tickets: rows } = await api.listTickets();
    setTickets(rows.map(adaptTicket));
    // Lazy SLA-breach sweep: no scheduler exists server-side, so escalation
    // is checked opportunistically once per refresh instead. Best-effort —
    // a failed sweep should never block the ticket list from loading.
    api.sweepEscalations().catch(() => {});
  }, []);
  const refreshProjects = useCallback(async () => {
    const { projects: rows } = await api.listProjects();
    const full = await Promise.all(rows.map(async (row) => {
      const p = adaptProject(row);
      try {
        const detail = await api.getProject(row.id);
        p.tasks = detail.tasks.map(adaptTask);
        p.ms = detail.milestones.map(adaptMilestone);
        p.escalations = detail.escalations.map(adaptEscalation);
        p.documents = (detail.documents || []).map(adaptProjectDocument);
        p.phases = (detail.phases || []).map(adaptPhase);
        p.risks = (detail.risks || []).map(adaptRisk);
        p.issues = (detail.issues || []).map(adaptIssue);
        p.actions = (detail.actions || []).map(adaptAction);
        p.decisions = (detail.decisions || []).map(adaptDecision);
        p.changes = (detail.changeRequests || []).map(adaptChangeRequest);
      } catch { /* leave shell if detail fetch fails */ }
      return p;
    }));
    setProjects(full);
    // Lazy overdue-project sweep, same pattern as the ticket SLA sweep above:
    // no scheduler exists server-side, so this runs opportunistically once
    // per refresh. Best-effort — must never block the project list.
    api.sweepProjectEscalations().catch(() => {});
  }, []);
  const refreshNotifs = useCallback(async () => {
    const { notifications } = await api.listNotifications();
    setNotifs(notifications.map((n) => ({
      id: n.id, user: n.user_id, read: !!n.read_at, at: n.created_at,
      text: { en: n.body_en, ar: n.body_ar },
    })));
  }, []);
  const refreshTeams = useCallback(async () => {
    const { teams: rows } = await api.listTeams();
    setTeams(rows.map(adaptTeam));
  }, []);
  const refreshApprovals = useCallback(async () => {
    const { approvals: rows } = await api.listApprovals();
    setApprovals(rows.map((a) => ({
      id: a.id, kind: a.kind, entity_id: a.entity_id,
      requestedBy: a.requested_by, requester_name: a.requester_name,
      approver: a.approver_id, state: a.state, at: a.created_at,
      targetSectionCode: a.target_section_code, claimScope: a.claim_scope,
      sequenceOrder: a.sequence_order, totalSteps: Number(a.total_steps || 1),
      payload: a.payload || null,
    })));
  }, []);

  // Restore session on load.
  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    const savedUser = localStorage.getItem(USER_KEY);
    if (token && savedUser) {
      setAuthToken(token);
      setUser(JSON.parse(savedUser));
    }
    setBooting(false);
  }, []);

  const refreshUsers = useCallback(async () => {
    const { users: rows } = await api.listUsers();
    setDirectory(rows); setUserDirectory(rows);
  }, []);

  const refreshCatalog = useCallback(async () => {
    const [{ departments }, { sections }, { categories }, { subcategories }, { sla }, { priorityMatrix }, { escalationLevels }] = await Promise.all([
      api.listDepartments(), api.listSections(), api.listCategories(), api.listSubcategories(),
      api.listSla(), api.listPriorityMatrix(), api.listEscalationLevels(),
    ]);
    setDeptsRaw(departments); setSectionsRaw(sections);
    setCategoriesRaw(categories); setSubcategoriesRaw(subcategories);
    setSlaRaw(sla); setPriorityMatrixRaw(priorityMatrix); setEscalationLevelsRaw(escalationLevels);
    setDepartmentDirectory(departments.filter((d) => d.active));
    setSectionDirectory(sections.filter((s) => s.active));
    setCategoryDirectory(categories, subcategories);
    setSlaDirectory(sla);
    setPriorityMatrixDirectory(priorityMatrix);
  }, []);

  const refreshEscalationTeam = useCallback(async () => {
    const { members } = await api.listEscalationTeam();
    setEscalationTeam(members);
  }, []);

  const refreshAssets = useCallback(async () => {
    const [{ assets: a }, { configurationItems: c }] = await Promise.all([
      api.listAssets(), api.listConfigurationItems(),
    ]);
    setAssets(a); setConfigurationItems(c);
  }, []);
  const refreshKb = useCallback(async () => {
    const { articles } = await api.listKbArticles({ status: 'published' });
    setKbArticles(articles);
  }, []);
  const refreshRotaConfig = useCallback(async () => {
    const [{ dutyTypes }, { locations }] = await Promise.all([api.listRotaDutyTypes(), api.listRotaLocations()]);
    setRotaDutyTypes(dutyTypes); setRotaLocations(locations);
  }, []);
  const refreshMyRota = useCallback(async () => {
    const { assignments } = await api.getMyRota();
    setMyRota(assignments);
  }, []);
  const refreshRotaPatterns = useCallback(async () => {
    const { patterns } = await api.listRotaPatterns();
    setRotaPatterns(patterns);
  }, []);

  // Load data once signed in.
  useEffect(() => {
    if (!user) return;
    Promise.all([
      refreshTickets(), refreshProjects(), refreshNotifs(), refreshApprovals(), refreshTeams(), refreshUsers(),
      refreshCatalog(), refreshEscalationTeam(), refreshAssets(), refreshKb(), refreshRotaConfig(), refreshMyRota(),
      refreshRotaPatterns(),
    ]).catch((e) => setError(e.message));
  }, [user, refreshTickets, refreshProjects, refreshNotifs, refreshApprovals, refreshTeams, refreshUsers, refreshCatalog,
    refreshEscalationTeam, refreshAssets, refreshKb, refreshRotaConfig, refreshMyRota, refreshRotaPatterns]);

  const login = async (email, password) => {
    const { token, user: u } = await api.login(email, password);
    setAuthToken(token);
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(u));
    setUser(u);
  };
  const logout = async () => {
    try { await api.logout(); } catch { /* best-effort */ }
    setAuthToken(null);
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setUser(null);
    setTickets([]); setProjects([]); setNotifs([]); setTeams([]);
  };

  // Report data is fetched on demand by the Reports page rather than held in
  // global state — each report is a live aggregate query.
  const reports = {
    sla: (days) => api.reportSlaCompliance(days),
    volume: (days) => api.reportTicketVolume(days),
    portfolio: () => api.reportPortfolioHealth(),
    delayAging: () => api.reportDelayAging(),
    ticketsByUser: (params) => api.reportTicketsByUser(params),
    projectsByUser: (params) => api.reportProjectsByUser(params),
  };

  const canTake = (ticket) => user.role === 'admin' || (user.role === 'agent' && user.section_code === ticket.section);
  // Mirrors backend rules.js canLinkDependency: ticket owner or admin only.
  const canLinkDependency = (ticket) => user.role === 'admin' || canTake(ticket);
  // Mirrors backend rules.js canClaimCrossDept: someone outside the ticket's
  // own section, and only if they belong to a real section themselves.
  const canClaim = (ticket) => user.role !== 'admin' && !canTake(ticket) && !!user.section_code;

  const api_ = {
    lang, setLang, tr, user, booting, error,

    login, logout,
    canTake, canLinkDependency, canClaim,
    tickets, projects, notifs, approvals, teams, escalationTeam,
    users: directory,
    theme, setTheme, toggleTheme,

    // Full detail (comments, history, attachments, approval/reassign state)
    // is only sent by the single-ticket endpoint — the list keeps payloads
    // small. Drawer components call this on open.
    getTicketDetail: async (id) => {
      const d = await api.getTicket(id);
      const base = adaptTicket(d.ticket);
      const ticketChain = d.approvals.filter((a) => a.kind === 'ticket')
        .sort((a, b) => a.sequence_order - b.sequence_order);
      const pendingStep = ticketChain.find((a) => a.state === 'pending');
      const reassign = d.approvals.find((a) => a.kind === 'reassignment' && a.state === 'pending');
      const claim = d.approvals.find((a) => a.kind === 'dept_claim' && a.state === 'pending');
      return {
        ...base,
        comments: d.comments.map(adaptComment),
        history: d.history.map(adaptHistory),
        attachments: d.attachments.map((a) => ({ id: a.id, ticketId: d.ticket.id, name: a.file_name, size: a.size_bytes, type: a.mime_type, by: a.uploader_id, at: a.created_at })),
        approval: pendingStep ? adaptApproval(pendingStep) : null,
        approvalChain: ticketChain.map(adaptApproval),
        reassign: reassign ? { requestedBy: reassign.requested_by, state: 'pending', at: reassign.created_at, approvalId: reassign.id } : null,
        claim: claim ? { requestedBy: claim.requested_by, targetSection: claim.target_section_code, scope: claim.claim_scope, approver: claim.approver_id, state: 'pending', at: claim.created_at, approvalId: claim.id } : null,
        children: (d.children || []).map((c) => ({ id: c.id, number: c.number, status: c.status, section: c.section_code })),
        dependencies: (d.dependencies || []).map(adaptDependency),
        escalation: d.escalation ? d.escalation.severity : null,
        escalationLevel: d.escalation ? d.escalation.level : null,
      };
    },

    createTicket: async ({ title, desc, requestType, cat1, cat2, priority, linkedProjectId, customFields, assetId, ciId }) => {
      const r = await api.createTicket({
        title, description: desc, requestType, category: cat1, subcategory: cat2, priority, linkedProjectId, customFields, assetId, ciId,
      });
      await Promise.all([refreshTickets(), refreshNotifs()]);
      return { id: r.id, number: r.number };
    },
    setStatus: async (id, status, comment) => { await api.setTicketStatus(id, status, comment); await refreshTickets(); },
    getApprovalPreview: (subcategoryCode) => api.getApprovalPreview(subcategoryCode),
    getSubcategoryFields: (subcategoryCode) => api.getSubcategoryFields(subcategoryCode),
    assign: async (id) => { await api.assignTicket(id); await refreshTickets(); },
    requestReassign: async (id) => { await api.assignTicket(id); await Promise.all([refreshTickets(), refreshApprovals()]); }, // same endpoint: non-owner call raises a reassignment approval
    decideReassign: async (approvalId, approve) => { await api.decideApproval(approvalId, approve); await Promise.all([refreshTickets(), refreshNotifs(), refreshApprovals()]); },
    decideApproval: async (approvalId, approve) => { await api.decideApproval(approvalId, approve); await Promise.all([refreshTickets(), refreshNotifs(), refreshApprovals()]); },
    addComment: async (id, text) => { await api.addTicketComment(id, text); await refreshTickets(); },

    // Dependency handoff: spin off a child ticket in another section. Child
    // resolution auto-notifies + reopens the parent server-side.
    linkDependency: async (id, body) => { const r = await api.linkDependency(id, body); await Promise.all([refreshTickets(), refreshNotifs()]); return r; },
    assignDependency: async (id, userId) => { await api.assignDependency(id, userId); await Promise.all([refreshTickets(), refreshNotifs()]); },
    commentOnDependency: async (id, body) => { await api.commentOnDependency(id, body); await Promise.all([refreshTickets(), refreshNotifs()]); },
    resolveDependency: async (id) => { await api.resolveDependency(id); await Promise.all([refreshTickets(), refreshNotifs()]); },
    // Cross-department claim: always approval-gated by the owning department.
    requestClaim: async (id, scope) => { await api.claimTicket(id, scope); await Promise.all([refreshTickets(), refreshApprovals()]); },
    decideClaim: async (approvalId, approve, reason) => { await api.decideApproval(approvalId, approve, reason); await Promise.all([refreshTickets(), refreshNotifs(), refreshApprovals()]); },

    // Backend-supported project actions.
    moveTask: async (_projectId, taskId, col) => { await api.moveTask(taskId, col); await refreshProjects(); },
    addTask: async (projectId, { title, description, est, estHours, due, assigneeId, phaseId }) => {
      await api.addProjectTask(projectId, { title, description, estDays: est, estHours, dueDate: due, assigneeId, phaseId });
      await refreshProjects();
    },
    assignTask: async (taskId, assigneeId) => { await api.assignTask(taskId, assigneeId); await refreshProjects(); },
    setTaskPhase: async (taskId, phaseId) => { await api.setTaskPhase(taskId, phaseId); await refreshProjects(); },
    addPhase: async (projectId, body) => { const r = await api.addPhase(projectId, body); await refreshProjects(); return r; },
    updatePhase: async (phaseId, body) => { await api.updatePhase(phaseId, body); await refreshProjects(); },
    removePhase: async (phaseId) => { await api.removePhase(phaseId); await refreshProjects(); },
    escalateProject: async (projectId, { reason, to, cc, assignedTo }) => {
      await api.escalateProject(projectId, { reason, to, cc, assignedTo });
      await Promise.all([refreshProjects(), refreshNotifs()]);
    },
    assignEscalation: async (id, userId) => { await api.assignEscalation(id, userId); await Promise.all([refreshProjects(), refreshNotifs()]); },
    commentOnEscalation: async (id, body) => { await api.commentOnEscalation(id, body); await Promise.all([refreshProjects(), refreshNotifs()]); },
    resolveEscalation: async (id) => { await api.resolveEscalation(id); await Promise.all([refreshProjects(), refreshNotifs()]); },
    taskComment: async (_projectId, taskId, text) => { await api.addTaskComment(taskId, text); await refreshProjects(); },

    // Project governance: Risks / Issues / Actions / Decisions / Change Requests.
    createRisk: async (projectId, body) => { const r = await api.createRisk(projectId, body); await refreshProjects(); return r; },
    updateRisk: async (riskId, body) => { await api.updateRisk(riskId, body); await refreshProjects(); },
    createIssue: async (projectId, body) => { const r = await api.createIssue(projectId, body); await refreshProjects(); return r; },
    updateIssue: async (issueId, body) => { await api.updateIssue(issueId, body); await refreshProjects(); },
    createAction: async (projectId, body) => { const r = await api.createAction(projectId, body); await refreshProjects(); return r; },
    updateAction: async (actionId, body) => { await api.updateAction(actionId, body); await refreshProjects(); },
    createDecision: async (projectId, body) => { const r = await api.createDecision(projectId, body); await refreshProjects(); return r; },
    createChangeRequest: async (projectId, body) => { const r = await api.createChangeRequest(projectId, body); await refreshProjects(); return r; },
    submitChangeRequest: async (changeId) => { await api.submitChangeRequest(changeId); await Promise.all([refreshProjects(), refreshNotifs(), refreshApprovals()]); },
    implementChangeRequest: async (changeId) => { await api.implementChangeRequest(changeId); await refreshProjects(); },
    createProject: async (body) => {
      const r = await api.createProject(body);
      await refreshProjects();
      return r;
    },
    updateProject: async (id, body) => {
      const r = await api.updateProject(id, body);
      await refreshProjects();
      return r;
    },
    deleteProject: async (id, confirmName) => { await api.deleteProject(id, confirmName); await refreshProjects(); },
    deleteTask: async (_projectId, taskId) => { await api.deleteTask(taskId); await refreshProjects(); },

    // Admin: user directory edits (personnel number, title, dept/section/role).
    updateUser: async (id, body) => { const r = await api.updateUser(id, body); await refreshUsers(); return r; },
    setUserPassword: (id, password) => api.setUserPassword(id, password),

    // Admin: service catalog management (departments/sections/categories/subcategories).
    deptsRaw, sectionsRaw, categoriesRaw, subcategoriesRaw, slaRaw, priorityMatrixRaw, escalationLevelsRaw,
    createDepartment: async (body) => { const r = await api.createDepartment(body); await refreshCatalog(); return r; },
    updateDepartment: async (code, body) => { const r = await api.updateDepartment(code, body); await refreshCatalog(); return r; },
    createSection: async (body) => { const r = await api.createSection(body); await refreshCatalog(); return r; },
    updateSection: async (code, body) => { const r = await api.updateSection(code, body); await refreshCatalog(); return r; },
    createCategory: async (body) => { const r = await api.createCategory(body); await refreshCatalog(); return r; },
    updateCategory: async (code, body) => { const r = await api.updateCategory(code, body); await refreshCatalog(); return r; },
    createSubcategory: async (body) => { const r = await api.createSubcategory(body); await refreshCatalog(); return r; },
    updateSubcategory: async (code, body) => { const r = await api.updateSubcategory(code, body); await refreshCatalog(); return r; },
    // Approval chain steps are fetched on demand inside the open subcategory
    // modal, not held in global state — matches the per-detail-view pattern
    // used for report data elsewhere in this store.
    listApprovalSteps: (subcategoryCode) => api.listApprovalSteps(subcategoryCode),
    addApprovalStep: (subcategoryCode, body) => api.addApprovalStep(subcategoryCode, body),
    removeApprovalStep: (subcategoryCode, stepId) => api.removeApprovalStep(subcategoryCode, stepId),
    updateSla: async (priority, body) => { const r = await api.updateSla(priority, body); await refreshCatalog(); return r; },
    updatePriorityMatrix: async (impact, urgency, body) => {
      const r = await api.updatePriorityMatrix(impact, urgency, body); await refreshCatalog(); return r;
    },

    // Assets / Configuration Items / Knowledge Base — admin CRUD, plus
    // read access for any authenticated user (ticket-creation pickers).
    assets, configurationItems, kbArticles,
    createAsset: async (body) => { const r = await api.createAsset(body); await refreshAssets(); return r; },
    updateAsset: async (id, body) => { const r = await api.updateAsset(id, body); await refreshAssets(); return r; },
    createConfigurationItem: async (body) => { const r = await api.createConfigurationItem(body); await refreshAssets(); return r; },
    updateConfigurationItem: async (id, body) => { const r = await api.updateConfigurationItem(id, body); await refreshAssets(); return r; },
    listKbArticles: (params) => api.listKbArticles(params),
    getKbArticle: (id) => api.getKbArticle(id),
    createKbArticle: async (body) => { const r = await api.createKbArticle(body); await refreshKb(); return r; },
    updateKbArticle: async (id, body) => { const r = await api.updateKbArticle(id, body); await refreshKb(); return r; },

    // Rota — duty types/locations are small admin-config lists held in
    // global state (same pattern as SLA/priority matrix); month grids,
    // validation, and reconciliation are fetched on demand per view,
    // matching the per-detail-view pattern used for approval steps.
    rotaDutyTypes, rotaLocations, myRota, rotaPatterns,
    createRotaDutyType: async (body) => { const r = await api.createRotaDutyType(body); await refreshRotaConfig(); return r; },
    updateRotaDutyType: async (id, body) => { const r = await api.updateRotaDutyType(id, body); await refreshRotaConfig(); return r; },
    createRotaLocation: async (body) => { const r = await api.createRotaLocation(body); await refreshRotaConfig(); return r; },
    updateRotaLocation: async (id, body) => { const r = await api.updateRotaLocation(id, body); await refreshRotaConfig(); return r; },
    getRotaMonth: (year, month, deptCode, sectionCode) => api.getRotaMonth(year, month, deptCode, sectionCode),
    createRotaMonth: (body) => api.createRotaMonth(body),
    publishRotaMonth: (id) => api.publishRotaMonth(id),
    copyPreviousRotaMonth: (id) => api.copyPreviousRotaMonth(id),
    bulkCreateRotaAssignments: (body) => api.bulkCreateRotaAssignments(body),
    removeRotaAssignment: (id) => api.removeRotaAssignment(id),
    updateRotaAssignment: (id, body) => api.updateRotaAssignment(id, body),
    validateRotaMonth: (id, restHours) => api.validateRotaMonth(id, restHours),
    recordRotaAttendance: (body) => api.recordRotaAttendance(body),
    getRotaReconciliation: (id) => api.getRotaReconciliation(id),
    // Patterns: reusable day-level rotation templates. createRotaPattern/
    // updateRotaPattern refresh the global list (small, admin-config
    // sized); preview/apply/cancel are per-action calls, not cached.
    createRotaPattern: async (body) => { const r = await api.createRotaPattern(body); await refreshRotaPatterns(); return r; },
    updateRotaPattern: async (id, body) => { const r = await api.updateRotaPattern(id, body); await refreshRotaPatterns(); return r; },
    previewRotaPattern: (id, body) => api.previewRotaPattern(id, body),
    applyRotaPattern: (id, body) => api.applyRotaPattern(id, body),
    cancelRotaPatternAssignment: (id, body) => api.cancelRotaPatternAssignment(id, body),
    getRotaCoverage: (params) => api.getRotaCoverage(params),
    getRotaReport: (params) => api.getRotaReport(params),
    updateEscalationLevel: async (level, body) => {
      const r = await api.updateEscalationLevel(level, body); await refreshCatalog(); return r;
    },

    // Teams
    createTeam: async (body) => { const r = await api.createTeam(body); await refreshTeams(); return r; },
    addTeamMember: async (teamId, userId, roleInTeam) => { await api.addTeamMember(teamId, userId, roleInTeam); await refreshTeams(); },
    removeTeamMember: async (teamId, userId) => { await api.removeTeamMember(teamId, userId); await refreshTeams(); },

    // Admin: escalation team — who receives automatic overdue-project escalations.
    addEscalationTeamMember: async (userId) => { await api.addEscalationTeamMember(userId); await refreshEscalationTeam(); },
    removeEscalationTeamMember: async (userId) => { await api.removeEscalationTeamMember(userId); await refreshEscalationTeam(); },

    // Workforce: read-only employee directory, fetched on demand by the
    // Workforce page (server-side search/filter/pagination — never held as
    // one big app-wide array). refreshWorkforce re-runs the current
    // local-file import server-side; it does NOT contact D365.
    listWorkforceEmployees: (params) => api.listWorkforceEmployees(params),
    getWorkforceEmployee: (id) => api.getWorkforceEmployee(id),
    getWorkforceDepartmentCodes: () => api.getWorkforceDepartmentCodes(),
    refreshWorkforce: () => api.refreshWorkforce(),

    // Priority override — re-stamps SLA targets server-side.
    setPriority: async (id, priority, reason) => {
      await api.setTicketPriority(id, priority, reason);
      await refreshTickets();
    },

    // Attachments: real multipart upload, and an authenticated blob fetch for
    // view/download (a bare <a href> cannot carry the bearer token).
    addAttachment: async (ticketId, file) => api.uploadAttachment(ticketId, file),
    openAttachment: async (ticketId, attachmentId, fileName, inline = false) => {
      const blob = await api.downloadAttachment(ticketId, attachmentId, inline);
      const url = URL.createObjectURL(blob);
      if (inline) {
        window.open(url, '_blank', 'noopener');
      } else {
        const a = document.createElement('a');
        a.href = url; a.download = fileName || 'attachment';
        document.body.appendChild(a); a.click(); a.remove();
      }
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    },

    // Project documents: same real-upload / authenticated-blob pattern as
    // ticket attachments above.
    addProjectDocument: async (projectId, file) => { await api.uploadProjectDocument(projectId, file); await refreshProjects(); },
    openProjectDocument: async (projectId, docId, fileName, inline = false) => {
      const blob = await api.downloadProjectDocument(projectId, docId, inline);
      const url = URL.createObjectURL(blob);
      if (inline) {
        window.open(url, '_blank', 'noopener');
      } else {
        const a = document.createElement('a');
        a.href = url; a.download = fileName || 'document';
        document.body.appendChild(a); a.click(); a.remove();
      }
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    },
    // Mirrors backend rules.js canAccessProjectDocs exactly: owner, member
    // of the project's assigned team (teams state already carries member
    // lists), or a governance role. The backend re-checks this on every
    // request regardless of what the UI decides to show.
    canAccessProjectDocs: (project) => {
      if (project.owner === user.id) return true;
      if (['admin', 'ict_manager', 'dept_head', 'section_manager'].includes(user.role)) return true;
      const team = teams.find((t) => t.id === project.teamId);
      return !!team?.members?.some((m) => m.id === user.id);
    },

    // Same backend endpoint the Approvals inbox uses (POST /approvals/:id/decide,
    // kind='task_review') — finds the pending review approval for this task
    // and approves it, rather than duplicating that logic here.
    approveTask: async (_projectId, taskId) => {
      const pending = approvals.find((a) => a.kind === 'task_review' && a.entity_id === taskId);
      if (!pending) { setError('No pending review approval found for this task — refresh and try again.'); return; }
      await api.decideApproval(pending.id, true);
      await Promise.all([refreshProjects(), refreshNotifs(), refreshApprovals()]);
    },
    promoteToTask: async (ticketId, projectId) => {
      const r = await api.promoteTicketToTask(ticketId, projectId);
      await Promise.all([refreshTickets(), refreshProjects()]);
      return r;
    },

    markAllRead: async () => { await api.markAllNotificationsRead(); await refreshNotifs(); },
    reports,
  };

  const value = useMemo(() => api_, [lang, user, booting, tickets, projects, notifs, approvals, teams, directory,
    deptsRaw, sectionsRaw, categoriesRaw, subcategoriesRaw, slaRaw, priorityMatrixRaw, escalationLevelsRaw, escalationTeam,
    assets, configurationItems, kbArticles, rotaDutyTypes, rotaLocations, myRota, rotaPatterns, error, theme]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// SLA state helper: ok | risk | breach | escalated. Reads the server-
// computed, pause-aware slaResponseState/slaResolutionState (rules.js
// slaFieldState — single source of truth, shared with the backend's own
// escalation sweep) rather than recomputing a second, independent
// heuristic client-side. Worst-of the two fields wins; 'paused'/
// 'completed' both read as 'ok' for badge purposes (a paused or already-
// met deadline isn't something to flag). 'escalated' only appears once
// the backend sweep has actually recorded a ticket_escalations row
// (ticket.escalation, set by getTicketDetail) — the list view still
// shows plain 'breach' since it doesn't carry that field, escalation is
// a detail-view-only distinction.
const SLA_STATE_MAP = { breached: 'breach', at_risk: 'risk', on_track: 'ok', paused: 'ok', completed: 'ok' };
const SLA_STATE_RANK = { breach: 3, risk: 2, ok: 1 };
export function slaState(ticket) {
  if (ticket.escalation) return 'escalated';
  const states = [ticket.slaResponseState, ticket.slaResolutionState]
    .filter(Boolean).map((s) => SLA_STATE_MAP[s] || 'ok');
  if (states.length) return states.reduce((worst, s) => (SLA_STATE_RANK[s] > SLA_STATE_RANK[worst] ? s : worst), 'ok');

  // Fallback for any caller that hasn't gone through adaptTicket (should
  // not happen in practice — kept only as a defensive default).
  if (['resolved', 'closed', 'waiting_user', 'on_hold', 'pending_approval'].includes(ticket.status)) return 'ok';
  const due = new Date(ticket.resDue).getTime();
  const created = new Date(ticket.createdAt).getTime();
  const now = Date.now();
  if (now > due) return 'breach';
  if ((due - now) / (due - created) < 0.25) return 'risk';
  return 'ok';
}
