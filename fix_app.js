const fs = require('fs');
let app = fs.readFileSync('frontend/src/App.jsx', 'utf8');
app = app.replace(
`    { to: '/my-work', icon: '🗂️', key: 'myWork' },
    { to: '/tasks', icon: '📝', key: 'tasksNav' },
    { to: '/team-schedule', icon: '📅', key: 'teamSchedule' },,
    { to: '/tickets', icon: '🎫', key: 'tickets' },
    { to: '/approvals', icon: '✅', key: 'approvals', badge: pendingApprovals, roles: ['admin', 'dept_head', 'ict_manager', 'section_manager'] },
    { to: '/projects', icon: '📋', key: 'projects' },`,
`    { to: '/my-work', icon: '🗂️', key: 'myWork' },
    { to: '/projects', icon: '📋', key: 'projects' },
    { to: '/tasks', icon: '📝', key: 'tasksNav' },
    { to: '/team-schedule', icon: '📅', key: 'teamSchedule' },
    { to: '/tickets', icon: '🎫', key: 'tickets' },
    { to: '/approvals', icon: '✅', key: 'approvals', badge: pendingApprovals, roles: ['admin', 'dept_head', 'ict_manager', 'section_manager'] },`
);
fs.writeFileSync('frontend/src/App.jsx', app);
console.log('App.jsx fixed');
