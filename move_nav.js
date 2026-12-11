const fs = require('fs');

let app = fs.readFileSync('frontend/src/App.jsx', 'utf8');

// Find the team-schedule line and remove it
const teamScheduleRegex = /[\s\n]*\{\s*to:\s*'\/team-schedule',\s*icon:\s*'.*?',\s*key:\s*'teamSchedule'\s*\},/;
const teamScheduleMatch = app.match(teamScheduleRegex);

if (teamScheduleMatch) {
  const teamScheduleLine = teamScheduleMatch[0].trim();
  app = app.replace(teamScheduleRegex, '');
  
  // Insert it after tasksNav
  app = app.replace(
    /\{\s*to:\s*'\/tasks',\s*icon:\s*'.*?',\s*key:\s*'tasksNav'\s*\},/,
    (match) => match + '\n    ' + teamScheduleLine + ','
  );
  
  fs.writeFileSync('frontend/src/App.jsx', app);
}
