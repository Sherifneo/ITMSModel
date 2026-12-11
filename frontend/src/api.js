// Thin REST client for the live SBAHC PMTS backend. Bearer-token auth, JSON
// in/out. Every function throws on non-2xx so callers can surface real errors
// instead of silently no-op'ing.
export const API_BASE = 'https://your-app.example.com';

let authToken = null;
export const setAuthToken = (t) => { authToken = t; };

async function request(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  const res = await fetch(`${API_BASE}${path}`, {
    method, headers, body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch { /* empty body */ }
  if (!res.ok) {
    const err = new Error(data?.error || `HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

// Multipart upload: the browser must set its own boundary, so Content-Type is
// deliberately omitted here.
async function upload(path, file) {
  const headers = {};
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  const form = new FormData();
  form.append('file', file);
  const res = await fetch(`${API_BASE}${path}`, { method: 'POST', headers, body: form });
  let data = null;
  try { data = await res.json(); } catch { /* empty body */ }
  if (!res.ok) {
    const err = new Error(data?.error || `HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

// Authenticated file fetch: a plain <a href> cannot carry the bearer token,
// so the file is pulled as a blob and handed to the browser via an object URL.
async function download(path) {
  const headers = {};
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  const res = await fetch(`${API_BASE}${path}`, { headers });
  if (!res.ok) {
    let data = null;
    try { data = await res.json(); } catch { /* non-JSON error */ }
    const err = new Error(data?.error || `HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return res.blob();
}

export const api = {
  // TEMP (UAT, no password requirement yet): email-only login.
  login: (email, password) => request('/auth/login', { method: 'POST', body: { email, password } }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  me: () => request('/auth/me'),

  listTickets: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
    return request(`/tickets${qs ? `?${qs}` : ''}`);
  },
  getTicket: (id) => request(`/tickets/${id}`),
  createTicket: (body) => request('/tickets', { method: 'POST', body }),
  setTicketStatus: (id, status, comment) => request(`/tickets/${id}/status`, { method: 'POST', body: { status, comment } }),
  getApprovalPreview: (subcategoryCode) => request(`/tickets/approval-preview?subcategory=${encodeURIComponent(subcategoryCode)}`),
  addTicketComment: (id, body, internal = false) =>
    request(`/tickets/${id}/comments`, { method: 'POST', body: { body, internal } }),
  assignTicket: (id) => request(`/tickets/${id}/assign`, { method: 'POST' }),
  setTicketPriority: (id, priority, reason) =>
    request(`/tickets/${id}/priority`, { method: 'POST', body: { priority, reason } }),
  linkDependency: (id, body) => request(`/tickets/${id}/link-dependency`, { method: 'POST', body }),
  promoteTicketToTask: (id, projectId) => request(`/tickets/${id}/promote-to-task`, { method: 'POST', body: { projectId } }),
  assignDependency: (id, userId) => request(`/tickets/dependencies/${id}/assign`, { method: 'POST', body: { userId } }),
  commentOnDependency: (id, body) => request(`/tickets/dependencies/${id}/comments`, { method: 'POST', body: { body } }),
  resolveDependency: (id) => request(`/tickets/dependencies/${id}/resolve`, { method: 'POST' }),
  claimTicket: (id, scope) => request(`/tickets/${id}/claim`, { method: 'POST', body: { scope } }),
  sweepEscalations: () => request('/tickets/escalations/sweep', { method: 'POST' }),
  uploadAttachment: (id, file) => upload(`/tickets/${id}/attachments`, file),
  downloadAttachment: (ticketId, attachmentId, inline = false) =>
    download(`/tickets/${ticketId}/attachments/${attachmentId}/download${inline ? '?disposition=inline' : ''}`),

  listApprovals: () => request('/approvals'),
  decideApproval: (id, approve, reason) =>
    request(`/approvals/${id}/decide`, { method: 'POST', body: { approve, reason } }),

  listProjects: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
    return request(`/projects${qs ? `?${qs}` : ''}`);
  },
  getProject: (id) => request(`/projects/${id}`),
  createProject: (body) => request('/projects', { method: 'POST', body }),
  updateProject: (id, body) => request(`/projects/${id}`, { method: 'PUT', body }),
  deleteProject: (id, confirmName) => request(`/projects/${id}`, { method: 'DELETE', body: { confirmName } }),
  addProjectTask: (id, body) => request(`/projects/${id}/tasks`, { method: 'POST', body }),
  assignTask: (taskId, assigneeId) =>
    request(`/projects/tasks/${taskId}/assign`, { method: 'POST', body: { assigneeId } }),
  moveTask: (taskId, col) => request(`/projects/tasks/${taskId}/move`, { method: 'POST', body: { col } }),
  addTaskComment: (taskId, body) => request(`/projects/tasks/${taskId}/comments`, { method: 'POST', body: { body } }),
  deleteTask: (taskId) => request(`/projects/tasks/${taskId}`, { method: 'DELETE' }),
  addMilestone: (id, body) => request(`/projects/${id}/milestones`, { method: 'POST', body }),
  addPhase: (projectId, body) => request(`/projects/${projectId}/phases`, { method: 'POST', body }),
  updatePhase: (phaseId, body) => request(`/projects/phases/${phaseId}`, { method: 'PUT', body }),
  removePhase: (phaseId) => request(`/projects/phases/${phaseId}`, { method: 'DELETE' }),
  setTaskPhase: (taskId, phaseId) => request(`/projects/tasks/${taskId}/phase`, { method: 'POST', body: { phaseId } }),
  uploadProjectDocument: (id, file) => upload(`/projects/${id}/documents`, file),
  downloadProjectDocument: (projectId, docId, inline = false) =>
    download(`/projects/${projectId}/documents/${docId}/download${inline ? '?disposition=inline' : ''}`),
  escalateProject: (id, body) => request(`/projects/${id}/escalate`, { method: 'POST', body }),
  assignEscalation: (id, userId) => request(`/projects/escalations/${id}/assign`, { method: 'POST', body: { userId } }),
  commentOnEscalation: (id, body) => request(`/projects/escalations/${id}/comments`, { method: 'POST', body: { body } }),
  resolveEscalation: (id) => request(`/projects/escalations/${id}/resolve`, { method: 'POST' }),
  sweepProjectEscalations: () => request('/projects/escalations/sweep', { method: 'POST' }),

  createRisk: (projectId, body) => request(`/projects/${projectId}/risks`, { method: 'POST', body }),
  updateRisk: (riskId, body) => request(`/projects/risks/${riskId}`, { method: 'PUT', body }),
  createIssue: (projectId, body) => request(`/projects/${projectId}/issues`, { method: 'POST', body }),
  updateIssue: (issueId, body) => request(`/projects/issues/${issueId}`, { method: 'PUT', body }),
  createAction: (projectId, body) => request(`/projects/${projectId}/actions`, { method: 'POST', body }),
  updateAction: (actionId, body) => request(`/projects/actions/${actionId}`, { method: 'PUT', body }),
  createDecision: (projectId, body) => request(`/projects/${projectId}/decisions`, { method: 'POST', body }),
  createChangeRequest: (projectId, body) => request(`/projects/${projectId}/changes`, { method: 'POST', body }),
  submitChangeRequest: (changeId) => request(`/projects/changes/${changeId}/submit`, { method: 'POST' }),
  implementChangeRequest: (changeId) => request(`/projects/changes/${changeId}/implement`, { method: 'POST' }),

  listEscalationTeam: () => request('/escalation-team'),
  addEscalationTeamMember: (userId) => request('/escalation-team', { method: 'POST', body: { userId } }),
  removeEscalationTeamMember: (userId) => request(`/escalation-team/${userId}`, { method: 'DELETE' }),

  listWorkforceEmployees: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
    return request(`/workforce/employees${qs ? `?${qs}` : ''}`);
  },
  getWorkforceEmployee: (id) => request(`/workforce/employees/${id}`),
  getWorkforceDepartmentCodes: () => request('/workforce/department-codes'),
  refreshWorkforce: () => request('/workforce/refresh', { method: 'POST' }),

  listNotifications: () => request('/notifications'),
  markAllNotificationsRead: () => request('/notifications/read-all', { method: 'POST' }),

  listUsers: () => request('/users'),
  updateUser: (id, body) => request(`/users/${id}`, { method: 'PUT', body }),
  setUserPassword: (id, password) => request(`/users/${id}/password`, { method: 'POST', body: { password } }),

  listDepartments: () => request('/departments'),
  createDepartment: (body) => request('/departments', { method: 'POST', body }),
  updateDepartment: (code, body) => request(`/departments/${code}`, { method: 'PUT', body }),

  listSections: () => request('/sections'),
  createSection: (body) => request('/sections', { method: 'POST', body }),
  updateSection: (code, body) => request(`/sections/${code}`, { method: 'PUT', body }),

  listCategories: () => request('/categories'),
  createCategory: (body) => request('/categories', { method: 'POST', body }),
  updateCategory: (code, body) => request(`/categories/${code}`, { method: 'PUT', body }),

  listSubcategories: () => request('/subcategories'),
  createSubcategory: (body) => request('/subcategories', { method: 'POST', body }),
  updateSubcategory: (code, body) => request(`/subcategories/${code}`, { method: 'PUT', body }),

  listApprovalSteps: (subcategoryCode) => request(`/subcategories/${subcategoryCode}/approval-steps`),
  getSubcategoryFields: (subcategoryCode) => request(`/subcategories/${subcategoryCode}/fields`),
  addApprovalStep: (subcategoryCode, body) =>
    request(`/subcategories/${subcategoryCode}/approval-steps`, { method: 'POST', body }),
  removeApprovalStep: (subcategoryCode, stepId) =>
    request(`/subcategories/${subcategoryCode}/approval-steps/${stepId}`, { method: 'DELETE' }),

  listSla: () => request('/sla'),
  updateSla: (priority, body) => request(`/sla/${priority}`, { method: 'PUT', body }),
  listPriorityMatrix: () => request('/priority-matrix'),
  updatePriorityMatrix: (impact, urgency, body) => request(`/priority-matrix/${impact}/${urgency}`, { method: 'PUT', body }),
  listEscalationLevels: () => request('/escalation-levels'),
  updateEscalationLevel: (level, body) => request(`/escalation-levels/${level}`, { method: 'PUT', body }),

  listAssets: (q) => request(`/assets${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  createAsset: (body) => request('/assets', { method: 'POST', body }),
  updateAsset: (id, body) => request(`/assets/${id}`, { method: 'PUT', body }),

  listConfigurationItems: () => request('/configuration-items'),
  createConfigurationItem: (body) => request('/configuration-items', { method: 'POST', body }),
  updateConfigurationItem: (id, body) => request(`/configuration-items/${id}`, { method: 'PUT', body }),

  listKbArticles: (params) => {
    const qs = new URLSearchParams(params || {}).toString();
    return request(`/kb/articles${qs ? `?${qs}` : ''}`);
  },
  getKbArticle: (id) => request(`/kb/articles/${id}`),
  createKbArticle: (body) => request('/kb/articles', { method: 'POST', body }),
  updateKbArticle: (id, body) => request(`/kb/articles/${id}`, { method: 'PUT', body }),

  listRotaDutyTypes: () => request('/rota/duty-types'),
  createRotaDutyType: (body) => request('/rota/duty-types', { method: 'POST', body }),
  updateRotaDutyType: (id, body) => request(`/rota/duty-types/${id}`, { method: 'PUT', body }),
  listRotaLocations: () => request('/rota/locations'),
  createRotaLocation: (body) => request('/rota/locations', { method: 'POST', body }),
  updateRotaLocation: (id, body) => request(`/rota/locations/${id}`, { method: 'PUT', body }),
  getRotaMonth: (year, month, deptCode, sectionCode) => {
    const qs = new URLSearchParams({ deptCode, ...(sectionCode ? { sectionCode } : {}) }).toString();
    return request(`/rota/months/${year}/${month}?${qs}`);
  },
  createRotaMonth: (body) => request('/rota/months', { method: 'POST', body }),
  publishRotaMonth: (id) => request(`/rota/months/${id}/publish`, { method: 'POST' }),
  copyPreviousRotaMonth: (id) => request(`/rota/months/${id}/copy-previous`, { method: 'POST' }),
  bulkCreateRotaAssignments: (body) => request('/rota/assignments/bulk', { method: 'POST', body }),
  removeRotaAssignment: (id) => request(`/rota/assignments/${id}`, { method: 'DELETE' }),
  validateRotaMonth: (id, restHours) => request(`/rota/months/${id}/validate${restHours ? `?restHours=${restHours}` : ''}`),
  recordRotaAttendance: (body) => request('/rota/attendance', { method: 'POST', body }),
  getRotaReconciliation: (id) => request(`/rota/months/${id}/reconciliation`),
  getMyRota: () => request('/rota/mine'),
  updateRotaAssignment: (id, body) => request(`/rota/assignments/${id}`, { method: 'PUT', body }),

  listRotaPatterns: () => request('/rota/patterns'),
  createRotaPattern: (body) => request('/rota/patterns', { method: 'POST', body }),
  updateRotaPattern: (id, body) => request(`/rota/patterns/${id}`, { method: 'PUT', body }),
  previewRotaPattern: (id, body) => request(`/rota/patterns/${id}/preview`, { method: 'POST', body }),
  applyRotaPattern: (id, body) => request(`/rota/patterns/${id}/apply`, { method: 'POST', body }),
  cancelRotaPatternAssignment: (id, body) => request(`/rota/pattern-assignments/${id}`, { method: 'DELETE', body }),
  getRotaCoverage: (params) => {
    const qs = new URLSearchParams(params || {}).toString();
    return request(`/rota/coverage${qs ? `?${qs}` : ''}`);
  },
  getRotaReport: (params) => {
    const qs = new URLSearchParams(params || {}).toString();
    return request(`/rota/report${qs ? `?${qs}` : ''}`);
  },

  listTeams: () => request('/teams'),
  getTeam: (id) => request(`/teams/${id}`),
  createTeam: (body) => request('/teams', { method: 'POST', body }),
  addTeamMember: (id, userId, roleInTeam) =>
    request(`/teams/${id}/members`, { method: 'POST', body: { userId, roleInTeam } }),
  removeTeamMember: (id, userId) =>
    request(`/teams/${id}/members/${userId}`, { method: 'DELETE' }),

  reportSlaCompliance: (days) => request(`/reports/sla-compliance${days ? `?days=${days}` : ''}`),
  reportTicketVolume: (days) => request(`/reports/ticket-volume${days ? `?days=${days}` : ''}`),
  reportPortfolioHealth: () => request('/reports/portfolio-health'),
  reportDelayAging: () => request('/reports/delay-aging'),
  // Per-user rollups accept either a rolling window (days) or an explicit
  // from/to range; empty values are dropped so the server picks its default.
  reportTicketsByUser: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
    return request(`/reports/tickets-by-user${qs ? `?${qs}` : ''}`);
  },
  reportProjectsByUser: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
    return request(`/reports/projects-by-user${qs ? `?${qs}` : ''}`);
  },
};


// --- Tasks Management System ---
export const apiGetTasksMasterData = () => request('/tasks/master-data');
export const apiCreateTask = (data) => request('/tasks', { method: 'POST', body: data });
export const apiGetTasks = (params) => {
  const q = new URLSearchParams(params).toString();
  return request('/tasks' + (q ? '?' + q : ''));
};
export const apiGetTaskDetail = (id) => request('/tasks/' + id);
export const apiDeleteTask = (id) => request('/tasks/' + id, { method: 'DELETE' });
export const apiUpdateTaskStatus = (id, data) => request('/tasks/' + id + '/status', { method: 'PUT', body: data });
export const apiGetTaskTimeline = (id) => request(`/tasks/${id}/timeline`);
export const apiAddTaskComment = (id, comment) => request(`/tasks/${id}/comments`, { method: 'POST', body: { comment } });
export const apiAddTaskAssignment = (id, user_id, assignment_role) => request(`/tasks/${id}/assignments`, { method: 'POST', body: { user_id, assignment_role } });
export async function apiUpdateTaskSchedule(taskId, payload) {
  const headers = { 'Content-Type': 'application/json' };
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  const res = await fetch(`${API_BASE}/tasks/${taskId}/schedule`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(payload)
  });
  if (res.status === 409) {
    const errorData = await res.json();
    throw { status: 409, message: errorData.error, conflicts: errorData.conflicts };
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to update schedule');
  }
  return await res.json();
}

export const apiUpdateTaskDetails = (id, data) => request(`/tasks/${id}`, { method: 'PUT', body: data });
export const apiUploadTaskAttachment = (id, file) => upload(`/tasks/${id}/attachments`, file);
export const apiGetTaskAttachments = (id) => request(`/tasks/${id}/attachments`);
export const apiDownloadTaskAttachment = (taskId, attachmentId, inline = false) => 
  download(`/tasks/${taskId}/attachments/${attachmentId}/download${inline ? '?disposition=inline' : ''}`);
