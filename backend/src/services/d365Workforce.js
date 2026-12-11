// Future integration point: once SBAHC's D365 F&O OData endpoint and Azure
// app registration are available, this module becomes responsible for
// authenticating, calling the SBHCEmployeeDetails OData feed, validating
// the response shape, and synchronizing workforce_employees — replacing
// today's local-file import (import-workforce.js) without any change to
// the Workforce API, UI, or PMTS workflow code that consumes it (see
// backend/src/workforce.js).
//
// Not implemented in this pass — intentionally left as a documented
// boundary so POST /workforce/refresh has an obvious future home to call
// into once D365 connectivity exists. Do not wire this into any route
// until real OAuth/OData access is configured; POST /workforce/refresh
// must not claim to use this path before then.
export async function syncFromD365() {
  throw new Error(
    'D365 Workforce sync is not yet implemented — see backend/src/routes/workforce.js POST /refresh for the current local-file refresh path.');
}
