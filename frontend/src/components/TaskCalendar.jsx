import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../store.jsx';

const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function TaskCalendar({ tasks }) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [filters, setFilters] = useState({ my_tasks: true, team_tasks: true });
  const navigate = useNavigate();
  const timegridRef = useRef(null);
  const user = useStore(state => state.user);

  // Scroll to 8 AM by default on load
  useEffect(() => {
    if (timegridRef.current) {
      timegridRef.current.scrollTop = 8 * 60; // 8 AM
    }
  }, []);

  const getStartOfWeek = (d) => {
    const date = new Date(d);
    date.setDate(date.getDate() - date.getDay());
    date.setHours(0,0,0,0);
    return date;
  };

  const weekStart = getStartOfWeek(currentDate);
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + i);
    return d;
  });

  const prevWeek = () => {
    const d = new Date(currentDate);
    d.setDate(d.getDate() - 7);
    setCurrentDate(d);
  };
  
  const nextWeek = () => {
    const d = new Date(currentDate);
    d.setDate(d.getDate() + 7);
    setCurrentDate(d);
  };
  
  const goToday = () => setCurrentDate(new Date());

  // Filter Tasks
  const filteredTasks = useMemo(() => {
    return (tasks || []).filter(t => {
      if (filters.my_tasks && t.assigned_to_id === user?.id) return true;
      if (filters.team_tasks && t.assigned_to_id !== user?.id) return true;
      return false;
    });
  }, [tasks, filters, user]);

  const tasksByDay = useMemo(() => {
    const map = {};
    weekDays.forEach(d => {
      map[d.toDateString()] = [];
    });

    filteredTasks.forEach(t => {
      const dateStr = t.due_date || t.start_date || t.created_at;
      if (!dateStr) return;
      
      const d = new Date(dateStr);
      if (isNaN(d)) return;
      
      const key = d.toDateString();
      if (map[key]) {
        map[key].push(t);
      }
    });

    return map;
  }, [filteredTasks, weekDays]);

  const isToday = (date) => {
    return new Date().toDateString() === date.toDateString();
  };

  // Mini Calendar logic
  const monthStart = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
  const monthStartDay = monthStart.getDay();
  const daysInMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate();
  const miniCalDays = [];
  
  // padding previous month
  const prevMonthDays = new Date(currentDate.getFullYear(), currentDate.getMonth(), 0).getDate();
  for (let i = monthStartDay - 1; i >= 0; i--) {
    miniCalDays.push({ d: prevMonthDays - i, muted: true, date: new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, prevMonthDays - i) });
  }
  for (let i = 1; i <= daysInMonth; i++) {
    miniCalDays.push({ d: i, muted: false, date: new Date(currentDate.getFullYear(), currentDate.getMonth(), i) });
  }
  while (miniCalDays.length % 7 !== 0) {
    const nextD = miniCalDays.length - monthStartDay - daysInMonth + 1;
    miniCalDays.push({ d: nextD, muted: true, date: new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, nextD) });
  }

  const hours = Array.from({length: 24}, (_, i) => i);
  const hourHeight = 60;

  return (
    <div className="ms-cal-container">
      {/* Sidebar */}
      <div className="ms-cal-sidebar">
        {/* Mini Month Picker */}
        <div className="mini-cal">
          <div className="mini-cal-header">
            <div className="mini-cal-title">{monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}</div>
            <div className="ms-cal-nav">
              <button className="ms-cal-nav-btn" onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1))}>↑</button>
              <button className="ms-cal-nav-btn" onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1))}>↓</button>
            </div>
          </div>
          <div className="mini-cal-grid">
            {dayNames.map(d => <div key={d} className="mini-cal-day-name">{d[0]}</div>)}
            {miniCalDays.map((item, idx) => {
              const selected = getStartOfWeek(item.date).toDateString() === weekStart.toDateString();
              const today = isToday(item.date);
              let classes = "mini-cal-day";
              if (item.muted) classes += " muted";
              if (today) classes += " today";
              if (selected && !item.muted) classes += " selected";
              return (
                <div key={idx} className={classes} onClick={() => setCurrentDate(item.date)}>
                  {item.d}
                </div>
              );
            })}
          </div>
        </div>
        
        {/* Filters */}
        <div className="cal-filters">
          <div className="cal-filters-title">My calendars</div>
          <label className="cal-filter-item">
            <input type="checkbox" checked={filters.my_tasks} onChange={e => setFilters({...filters, my_tasks: e.target.checked})} />
            My Tasks
          </label>
          <label className="cal-filter-item">
            <input type="checkbox" checked={filters.team_tasks} onChange={e => setFilters({...filters, team_tasks: e.target.checked})} />
            Team Tasks
          </label>
        </div>
      </div>

      {/* Main Area */}
      <div className="ms-cal-main">
        {/* Header */}
        <div className="ms-cal-header">
          <button className="ms-cal-today-btn" onClick={goToday}>Today</button>
          <div className="ms-cal-nav">
            <button className="ms-cal-nav-btn" onClick={prevWeek}>&lt;</button>
            <button className="ms-cal-nav-btn" onClick={nextWeek}>&gt;</button>
          </div>
          <div className="ms-cal-header-title">
            {monthNames[weekStart.getMonth()]} {weekStart.getDate()} - {monthNames[weekDays[6].getMonth()]} {weekDays[6].getDate()}, {weekDays[6].getFullYear()}
          </div>
          <select className="select" style={{ width: 'auto', background: 'transparent' }} defaultValue="week">
            <option value="week">Work week</option>
            <option value="week">Week</option>
            <option value="month">Month</option>
          </select>
          <button className="btn primary" onClick={() => navigate('/tasks/new')} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: 16 }}>+</span> New
          </button>
        </div>

        {/* Grid Header (Days) */}
        <div className="ms-cal-grid-header">
          {weekDays.map((d, i) => (
            <div key={i} className={`ms-cal-day-header ${isToday(d) ? 'is-today' : ''}`}>
              <div className="ms-cal-day-name">{dayNames[i]}</div>
              <div className="ms-cal-day-number">{d.getDate()}</div>
            </div>
          ))}
        </div>

        {/* Time Grid */}
        <div className="ms-cal-timegrid-wrap" ref={timegridRef}>
          <div className="ms-cal-timegrid">
            
            {/* Background Hour Lines */}
            {hours.map(h => (
              <div key={`line-${h}`} className="ms-cal-hour-line" style={{ top: h * hourHeight }}></div>
            ))}

            {/* Time Column */}
            <div className="ms-cal-time-col">
              {hours.map(h => {
                if (h === 0) return null;
                const ampm = h >= 12 ? 'PM' : 'AM';
                const hr = h > 12 ? h - 12 : h;
                return (
                  <div key={h} className="ms-cal-time-label" style={{ top: h * hourHeight }}>
                    {hr} {ampm}
                  </div>
                );
              })}
            </div>

            {/* Day Columns */}
            <div className="ms-cal-days-col">
              {weekDays.map((d, i) => {
                const dayTasks = tasksByDay[d.toDateString()] || [];
                return (
                  <div key={i} className="ms-cal-day-lane">
                    {dayTasks.map((t, idx) => {
                      // Parse time, defaulting to 9 AM
                      let h = 9, m = 0, duration = 60; // 1 hour default
                      if (t.due_date && t.due_date.includes('T')) {
                        const dateObj = new Date(t.due_date);
                        if (!isNaN(dateObj.getHours())) {
                          h = dateObj.getHours();
                          m = dateObj.getMinutes();
                        }
                      } else if (t.start_date && t.start_date.includes('T')) {
                        const dateObj = new Date(t.start_date);
                        if (!isNaN(dateObj.getHours())) {
                          h = dateObj.getHours();
                          m = dateObj.getMinutes();
                        }
                      }
                      
                      const top = (h * hourHeight) + (m / 60 * hourHeight);
                      const height = duration;
                      const offset = (idx % 3) * 10; // Simple overlap cascading

                      return (
                        <div 
                          key={t.id} 
                          className="ms-cal-event"
                          style={{ 
                            top, 
                            height,
                            left: `calc(2px + ${offset}%)`,
                            width: `calc(96% - ${offset}%)`
                          }}
                          onClick={(e) => { e.stopPropagation(); navigate(`/tasks/${t.id}`); }}
                          title={t.title}
                        >
                          <div className="ms-cal-event-title">{t.title}</div>
                          <div className="ms-cal-event-time">
                            {h > 12 ? h - 12 : (h === 0 ? 12 : h)}:{m.toString().padStart(2, '0')} {h >= 12 ? 'PM' : 'AM'} 
                            {t.assigned_to_name ? ` • ${t.assigned_to_name.split(' ')[0]}` : ''}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

