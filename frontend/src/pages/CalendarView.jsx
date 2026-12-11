import React, { useState, useEffect } from 'react';
import { TaskCalendar } from '../components/TaskCalendar.jsx';
import { apiGetTasks } from '../api.js';

export default function CalendarView() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchTasks();
  }, []);

  const fetchTasks = () => {
    setLoading(true);
    apiGetTasks().then(res => {
      if (res.tasks) {
        setTasks(res.tasks);
      }
    }).catch(e => {
      setError(e.message || 'Failed to load tasks');
    }).finally(() => {
      setLoading(false);
    });
  };

  return (
    <div style={{ height: 'calc(100vh - 120px)', display: 'flex', flexDirection: 'column' }}>
      {loading ? (
        <div style={{ padding: 20 }}>Loading calendar data...</div>
      ) : error ? (
        <div className="callout warn" style={{ background: 'var(--danger-light)', color: 'var(--danger)', padding: 16, margin: 16, borderRadius: 8 }}>{error}</div>
      ) : (
        <div style={{ flex: 1, minHeight: 0 }}>
          <TaskCalendar tasks={tasks} />
        </div>
      )}
    </div>
  );
}
