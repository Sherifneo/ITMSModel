import React, { useState } from 'react';
import {
  LayoutDashboard, FolderKanban, ClipboardList, CheckSquare, 
  CalendarDays, Ticket, BadgeCheck, Users, UserCog, 
  BarChart3, Target, Settings, Globe, Bell
} from 'lucide-react';

import { HashRouter, Routes, Route, NavLink, Navigate, useLocation } from 'react-router-dom';
import { StoreProvider, useStore } from './store.jsx';
import { timeAgo } from './i18n.js';
import { Avatar, ThemeToggle, Modal } from './ui.jsx';
import { ProfileSettings } from './components/ProfileSettings.jsx';
import Dashboard from './pages/Dashboard.jsx';
import MyWork from './pages/MyWork.jsx';
import Rota from './pages/Rota.jsx';
import Tickets from './pages/Tickets.jsx';
import Approvals from './pages/Approvals.jsx';
import Projects from './pages/Projects.jsx';
import Tasks from './pages/Tasks.jsx';
import { TeamSchedule } from './pages/TeamSchedule.jsx';
import Reports from './pages/Reports.jsx';
import Kpis from './pages/Kpis.jsx';
import Teams from './pages/Teams.jsx';
import Workforce from './pages/Workforce.jsx';
import Admin from './pages/Admin.jsx';
import CalendarView from './pages/CalendarView.jsx';

function Backdrop() {
  return (
    <div className="backdrop">
      <div className="blob b1" /><div className="blob b2" /><div className="blob b3" />
    </div>
  );
}

// Seeded staging accounts — password shown once for the owner to distribute;
// clicking a card fills the form rather than signing in directly, since
// login now goes through the real auth API.
const QUICK_ACCOUNTS = [
  { email: 'admin.owner@example.com', roleKey: 'role_admin', label: 'Admin Owner' },
  { email: 'ravi.reddy112@example.com', roleKey: 'role_dept_head', label: 'Dummy Dept Head — ICT' },
  { email: 'vani.mishra101@example.com', roleKey: 'role_dept_head', label: 'Dummy Dept Head' },
  { email: 'rahul.varma102@example.com', roleKey: 'role_agent', label: 'Dummy Agent' },
  { email: 'priya.nair103@example.com', roleKey: 'role_staff', label: 'Dummy Staff' },
  { email: 'vikram.naidu122@example.com', roleKey: 'role_section_manager', label: 'Dummy Section Manager — E-Services' },
  { email: 'sanjay.kumar116@example.com', roleKey: 'role_section_manager', label: 'Dummy Section Manager — Network' },
  { email: 'anjali.joshi135@example.com', roleKey: 'role_agent', label: 'Dummy Agent — E-Services' },
  { email: 'suresh.pandey106@example.com', roleKey: 'role_section_manager', label: 'Dummy Section Manager — ERP' },
];

// Workforce access is restricted to this one named account — see the
// matching backend check (requireWorkforceAccess in
// backend/src/middleware.js). This is UI-only; the API enforces it
// independently, so hiding the nav item is convenience, not the boundary.
const WORKFORCE_ALLOWED_EMAILS = ['admin.owner@example.com'];

// Small modal for the actual credential entry — kept separate from the
// persona grid so the landing screen isn't a wall of fields; opened either
// by clicking a persona card (pre-fills its email) or the generic Sign In
// button below the grid (starts blank).
function Login() {
  const { tr, lang, setLang, login } = useStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('12345');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const signIn = async (e) => {
    e.preventDefault();
    setErr(''); setBusy(true);
    try { await login(email.trim(), password); }
    catch (ex) { setErr(ex.message === 'invalid credentials' ? tr('loginFailed') : ex.message); }
    finally { setBusy(false); }
  };

  return (
    <div className="login-page">
      <Backdrop />
      <div className="login-card glass glass-strong" style={{ maxWidth: 420, padding: '36px 32px', display: 'flex', flexDirection: 'column', gap: 24, margin: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="brand-logo" style={{ width: 48, height: 48, fontSize: 24, margin: 0, borderRadius: 12 }}>🏥</div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn sm ghost" onClick={() => setLang(lang === 'en' ? 'ar' : 'en')} style={{ padding: '6px 10px' }}><Globe size={16} style={{marginRight: 6}} />{tr('language')}</button>
            <ThemeToggle />
          </div>
        </div>
        
        <div>
          <h1 style={{ fontSize: 24, margin: '0 0 6px 0', letterSpacing: '-0.3px' }}>SBAHC Business Hub</h1>
          <div className="sub" style={{ fontSize: 13, color: 'var(--ink-2)' }}>{tr('hospital')}</div>
        </div>

        <form onSubmit={signIn} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ background: 'var(--glass-bg)', padding: '14px 16px', borderRadius: 10, border: '1px solid var(--accent)' }}>
            <label className="fld" style={{ fontSize: 11, marginBottom: 6, fontWeight: 700, color: 'var(--accent)' }}>✨ Demo Persona Quick-Select</label>
            <select 
              className="select" 
              style={{ width: '100%', padding: '8px 10px', fontSize: 13, background: 'var(--panel-bg)' }}
              onChange={e => {
                 setEmail(e.target.value);
                 setPassword('12345');
              }}
              value={email}
            >
              <option value="">-- Choose a persona... --</option>
              {QUICK_ACCOUNTS.map(a => (
                <option key={a.email} value={a.email}>{a.label} ({tr(a.roleKey)})</option>
              ))}
            </select>
          </div>

          <div>
            <label className="fld" style={{ fontSize: 13, marginBottom: 6 }}>Email Address</label>
            <input className="input" type="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" style={{ fontSize: 14, padding: 10 }} />
          </div>
          
          <div>
            <label className="fld" style={{ fontSize: 13, marginBottom: 6 }}>Password</label>
            <input className="input" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} style={{ fontSize: 14, padding: 10 }} />
          </div>

          {err && <div className="hint" style={{ color: 'var(--danger)', fontWeight: 600, fontSize: 13, padding: 8, background: 'var(--danger-light)', borderRadius: 6 }}>{err}</div>}

          <button className="btn primary" type="submit" disabled={busy} style={{ marginTop: 8, padding: '14px 16px', fontSize: 15, fontWeight: 600 }}>
            {busy ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="phi-note" style={{ textAlign: 'center', fontSize: 12, opacity: 0.8, marginTop: 8 }}>
          🛡️ {tr('demoNote')}
        </div>
      </div>
    </div>
  );
}

function NotifBell() {
  const { tr, lang, user, notifs, markAllRead } = useStore();
  const [open, setOpen] = useState(false);
  const mine = notifs.filter((n) => n.user === user.id);
  const unread = mine.filter((n) => !n.read).length;
  return (
    <div style={{ position: 'relative' }}>
      <button className="iconbtn" onClick={() => setOpen(!open)}>
        <Bell size={18} />{unread > 0 && <span className="bub">{unread}</span>}
      </button>
      {open && (
        <div className="notif-pop glass glass-strong">
          <div className="row" style={{ marginBottom: 8 }}>
            <b style={{ fontSize: 13.5 }}>{tr('notifications')}</b>
            <span style={{ flex: 1 }} />
            <button className="btn sm ghost" onClick={markAllRead}>{tr('markAllRead')}</button>
          </div>
          {mine.length === 0 && <div className="empty">{tr('noNotifications')}</div>}
          {mine.map((n) => (
            <div key={n.id} className={`notif-item ${n.read ? 'read' : 'unread'}`}>
              <div className="dot" />
              <div>
                <div>{n.text[lang]}</div>
                <div className="muted">{timeAgo(n.at, lang)}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const TITLES = {
  '/': 'dashboard', '/my-work': 'myWork', '/tickets': 'tickets', '/approvals': 'approvals',
  '/projects': 'projects', '/reports': 'reports', '/kpis': 'kpis',
  '/teams': 'teamsNav', '/workforce': 'workforceNav', '/admin': 'admin', '/rota': 'rotaNav',
};

function Shell() {
  const { tr, lang, setLang, user, logout, approvals } = useStore();
  const loc = useLocation();
  const titleKey = TITLES[loc.pathname]
    || (loc.pathname.startsWith('/projects') ? 'projects'
      : loc.pathname.startsWith('/kpis') ? 'kpis' : 'dashboard');
  const pendingApprovals = approvals.length;
  // Mobile only: sidebar is hidden by default below the 820px breakpoint and
  // opens as a dropdown from the hamburger button, closing on navigation.
  const [navOpen, setNavOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  React.useEffect(() => { setNavOpen(false); }, [loc.pathname]);

  const nav = [
    { to: '/', icon: <LayoutDashboard size={18} strokeWidth={2.2} />, key: 'dashboard' },
    { to: '/my-work', icon: <FolderKanban size={18} strokeWidth={2.2} />, key: 'myWork' },
    { to: '/projects', icon: <ClipboardList size={18} strokeWidth={2.2} />, key: 'projects' },
    { to: '/tasks', icon: <CheckSquare size={18} strokeWidth={2.2} />, key: 'tasksNav' },
    { to: '/calendar', icon: <CalendarDays size={18} strokeWidth={2.2} />, key: 'calendar' },
    { to: '/team-schedule', icon: <CalendarDays size={18} strokeWidth={2.2} />, key: 'teamSchedule' },
    { to: '/tickets', icon: <Ticket size={18} strokeWidth={2.2} />, key: 'tickets' },
    { to: '/approvals', icon: <BadgeCheck size={18} strokeWidth={2.2} />, key: 'approvals', badge: pendingApprovals, roles: ['admin', 'dept_head', 'ict_manager', 'section_manager'] },
    { to: '/teams', icon: <Users size={18} strokeWidth={2.2} />, key: 'teamsNav' },
    { to: '/workforce', icon: <UserCog size={18} strokeWidth={2.2} />, key: 'workforceNav', emails: WORKFORCE_ALLOWED_EMAILS },
    { to: '/reports', icon: <BarChart3 size={18} strokeWidth={2.2} />, key: 'reports' },
    { to: '/kpis', icon: <Target size={18} strokeWidth={2.2} />, key: 'kpis', roles: ['admin', 'auditor', 'ict_manager', 'section_manager', 'dept_head', 'agent'] },
    { to: '/admin', icon: <Settings size={18} strokeWidth={2.2} />, key: 'admin', roles: ['admin'] },
  ];

  return (
    <div className="shell">
      <Backdrop />
      {navOpen && <div className="nav-scrim" onClick={() => setNavOpen(false)} />}
      <aside className={`sidebar glass${navOpen ? ' open' : ''}`}>
        <div className="brand">
          <div className="brand-logo">🏥</div>
          <div>
            <div className="brand-name">SBAHC Business Hub</div>
            <div className="brand-sub">{tr('tagline')}</div>
          </div>
        </div>
        {nav.filter((n) => (!n.roles || n.roles.includes(user.role)) && (!n.emails || n.emails.includes(user.email))).map((n) => (
          <NavLink key={n.to} to={n.to} end={n.to === '/'}
            className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
            <span className="nav-icon">{n.icon}</span>{tr(n.key)}
            {n.badge > 0 && <span className="nav-badge">{n.badge}</span>}
          </NavLink>
        ))}
        <div className="sidebar-footer">
          <div className="userchip" onClick={() => setProfileOpen(true)} style={{ cursor: 'pointer' }} title="Profile Settings">
            <Avatar id={user.id} />
            <div className="who">
              <b>{lang === 'ar' ? user.name_ar : user.name_en}</b>
              <span>{tr(`role_${user.role}`)}</span>
            </div>
          </div>
          <button className="btn ghost sm" style={{ width: '100%', marginTop: 10 }} onClick={logout}>
            {tr('signOut')}
          </button>
        </div>
      </aside>
      <div className="main">
        <header className="topbar glass">
          <button className="iconbtn nav-toggle" onClick={() => setNavOpen((v) => !v)} aria-label="Menu">☰</button>
          <h1>{tr(titleKey)}</h1>
          <span className="demo-pill">{tr('demo')}</span>
          <span className="spacer" />
          <button className="btn sm" onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}><Globe size={16} style={{marginRight: 6}} />{tr('language')}</button>
          <ThemeToggle />
          <NotifBell />
        </header>
        <div className="content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/my-work" element={<MyWork />} />
            <Route path="/tickets" element={<Tickets />} />
            <Route path="/approvals" element={<Approvals />} />
            <Route path="/projects/*" element={<Projects />} />
            <Route path="/teams" element={<Teams />} />
            <Route path="/tasks/*" element={<Tasks />} />
            <Route path="/calendar" element={<CalendarView />} />
            <Route path="/team-schedule" element={<TeamSchedule />} />
            // <Route path="/rota" element={<Rota />} />
            <Route path="/workforce" element={WORKFORCE_ALLOWED_EMAILS.includes(user.email) ? <Workforce /> : <Navigate to="/" />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/kpis/*" element={<Kpis />} />
            <Route path="/admin" element={user.role === 'admin' ? <Admin /> : <Navigate to="/" />} />
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </div>
      </div>
      {profileOpen && <ProfileSettings onClose={() => setProfileOpen(false)} />}
    </div>
  );
}

function Gate() {
  const { user, booting } = useStore();
  if (booting) return <div className="login-page"><Backdrop /></div>;
  return user ? <Shell /> : <Login />;
}

export default function App() {
  return (
    <StoreProvider>
      <HashRouter>
        <Gate />
      </HashRouter>
    </StoreProvider>
  );
}
