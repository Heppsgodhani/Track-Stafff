import React, { useState, useEffect, useCallback } from 'react';
import { apiRequest } from '../client/src/services/api';
import { useAuth } from '../client/src/context/AuthContext';
import { useToast } from '../client/src/context/ToastContext';

function formatMinutes(totalMinutes) {
  if (!totalMinutes || totalMinutes <= 0) return '0h 00m';
  const h = Math.floor(totalMinutes / 60);
  const m = Math.round(totalMinutes % 60);
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

function getCategoryBadgeClass(category) {
  const map = {
    Development: 'cat-dev',
    Design: 'cat-design',
    Meeting: 'cat-meeting',
    'Code Review': 'cat-review',
    QA: 'cat-qa',
    Planning: 'cat-other'
  };
  return map[category] || 'cat-other';
}

export default function TimeLogsTab() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [logs, setLogs] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const todayISO = new Date().toISOString().split('T')[0];
  const [form, setForm] = useState({
    date: todayISO,
    project: '',
    task: '',
    category: 'Development',
    startTime: '09:30',
    endTime: '17:30',
    breakMinutes: 30,
    billable: true,
    notes: ''
  });

  const fetchLogs = useCallback(async () => {
    try {
      const data = await apiRequest('/timelogs');
      if (Array.isArray(data)) {
        const email = (user?.email || '').trim().toLowerCase();
        const mine = email
          ? data.filter((l) => !l.userEmail || l.userEmail.trim().toLowerCase() === email)
          : data;
        setLogs(mine);
      }
    } catch (err) {
      setLogs([]);
    }
  }, [user?.email]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  // Stats calculation
  let totalMinutes = 0;
  let totalBreakMinutes = 0;
  logs.forEach((l) => {
    totalMinutes += l.durationMinutes || 0;
    totalBreakMinutes += l.breakMinutes || 0;
  });

  let liveActiveMinutes = 0;
  try {
    const emailKey = (user?.email || 'default@trackstaff.com').trim().toLowerCase();
    const liveState =
      JSON.parse(localStorage.getItem(`timeState:${emailKey}`)) ||
      JSON.parse(localStorage.getItem('timeState'));
    if (liveState && liveState.activeMs) {
      liveActiveMinutes = Math.floor(liveState.activeMs / 60000);
    }
  } catch (e) {}

  const todayMinutes =
    logs
      .filter((l) => l.date === todayISO)
      .reduce((acc, l) => acc + (l.durationMinutes || 0), 0) + liveActiveMinutes;

  const progressPercent = Math.min(100, Math.round((totalMinutes / 2400) * 100));

  // Weekly chart data
  const daysOfWeek = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const currentDayIndex = (new Date().getDay() + 6) % 7;
  const dayMinutes = [0, 0, 0, 0, 0, 0, 0];
  logs.forEach((log) => {
    if (!log.date) return;
    const d = new Date(log.date);
    if (!isNaN(d)) {
      const idx = (d.getDay() + 6) % 7;
      dayMinutes[idx] += log.durationMinutes || 0;
    }
  });
  const maxMinutes = Math.max(540, ...dayMinutes);

  // Filtered logs
  const filteredLogs = logs.filter((log) => {
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      log.project.toLowerCase().includes(q) ||
      log.task.toLowerCase().includes(q) ||
      (log.notes && log.notes.toLowerCase().includes(q));
    const matchesCat = categoryFilter === 'all' || log.category === categoryFilter;
    return matchesSearch && matchesCat;
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    let durationMinutes = 60;
    if (form.startTime && form.endTime) {
      const [sh, sm] = form.startTime.split(':').map(Number);
      const [eh, em] = form.endTime.split(':').map(Number);
      let diff = eh * 60 + em - (sh * 60 + sm);
      if (diff < 0) diff += 24 * 60;
      durationMinutes = Math.max(0, diff - Number(form.breakMinutes || 0));
    }

    try {
      const created = await apiRequest('/timelogs', {
        method: 'POST',
        body: JSON.stringify({
          userEmail: user?.email || '',
          companyEmail: user?.companyEmail || '',
          date: form.date,
          project: form.project.trim(),
          task: form.task.trim(),
          category: form.category,
          startTime: form.startTime,
          endTime: form.endTime,
          durationMinutes,
          breakMinutes: Number(form.breakMinutes || 0),
          billable: form.billable,
          notes: form.notes.trim() || 'Work session logged manually.'
        })
      });
      setLogs((prev) => [created, ...prev]);
      showToast(`Time log added: ${formatMinutes(durationMinutes)} on ${form.project}`, 'success');
      setForm((p) => ({
        ...p,
        date: todayISO,
        project: '',
        task: '',
        notes: ''
      }));
    } catch (err) {
      showToast(err.message || 'Failed to save time log', 'danger');
    }
  };

  const handleDelete = async (logId) => {
    if (!window.confirm('Are you sure you want to delete this time entry?')) return;
    try {
      await apiRequest(`/timelogs/${logId}`, { method: 'DELETE' });
      setLogs((prev) => prev.filter((l) => l.id !== logId));
      showToast('Time log entry removed.', 'danger');
    } catch (err) {
      showToast(err.message || 'Failed to delete time log', 'danger');
    }
  };

  const handleExportCSV = () => {
    if (logs.length === 0) {
      showToast('No time logs available to export.', 'info');
      return;
    }

    const headers = [
      'Log ID', 'Date', 'Project', 'Task', 'Category',
      'Start Time', 'End Time', 'Duration (Minutes)', 'Break (Minutes)', 'Billable', 'Notes'
    ];
    const rows = logs.map((l) => [
      `"${l.id}"`,
      `"${l.date}"`,
      `"${(l.project || '').replace(/"/g, '""')}"`,
      `"${(l.task || '').replace(/"/g, '""')}"`,
      `"${l.category}"`,
      `"${l.startTime || ''}"`,
      `"${l.endTime || ''}"`,
      l.durationMinutes,
      l.breakMinutes,
      l.billable ? 'Yes' : 'No',
      `"${(l.notes || '').replace(/"/g, '""')}"`
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', `Timesheet_Report_${todayISO}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Timesheet report exported successfully!', 'info');
  };

  return (
    <div className="tab-content">
      <div
        className="page-header"
        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px' }}
      >
        <div>
          <div>Time Logs &amp; Timesheet</div>
          <div style={{ fontSize: '14px', fontWeight: 'normal', color: '#e9e1ff', marginTop: '4px' }}>
            Track work sessions, log project tasks, and monitor weekly targets
          </div>
        </div>
      </div>

      <div className="white-card">
        <div className="timelogs-container">
          {/* STATS OVERVIEW */}
          <div className="tl-stats-grid">
            <div className="tl-stat-card">
              <div className="tl-stat-icon purple">⏱️</div>
              <div className="tl-stat-info" style={{ flex: 1 }}>
                <div className="stat-val">{formatMinutes(totalMinutes)}</div>
                <div className="stat-lbl">This Week (Target: 40h)</div>
                <div className="tl-progress-bar">
                  <div className="tl-progress-fill" style={{ width: `${progressPercent}%` }}></div>
                </div>
              </div>
            </div>

            <div className="tl-stat-card">
              <div className="tl-stat-icon green">⚡</div>
              <div className="tl-stat-info">
                <div className="stat-val">{formatMinutes(todayMinutes)}</div>
                <div className="stat-lbl">Today&apos;s Active Time</div>
              </div>
            </div>

            <div className="tl-stat-card">
              <div className="tl-stat-icon amber">☕</div>
              <div className="tl-stat-info">
                <div className="stat-val">{formatMinutes(totalBreakMinutes)}</div>
                <div className="stat-lbl">Total Break Time</div>
              </div>
            </div>

            <div className="tl-stat-card">
              <div className="tl-stat-icon blue">🎯</div>
              <div className="tl-stat-info">
                <div className="stat-val">{progressPercent}%</div>
                <div className="stat-lbl">Weekly Target Met</div>
              </div>
            </div>
          </div>

          {/* WEEKLY HOURS CHART */}
          <div className="tl-chart-card">
            <div className="tl-chart-title">
              <span>📊 Daily Hours Breakdown (Target: 8h/day)</span>
              <span style={{ fontSize: '12.5px', color: '#64748b', fontWeight: 'normal' }}>
                Green = Today • Purple = Past Days
              </span>
            </div>
            <div className="tl-chart-bars">
              {daysOfWeek.map((day, idx) => {
                const mins = dayMinutes[idx];
                const heightPercent = Math.max(6, Math.min(100, (mins / maxMinutes) * 100));
                const isToday = idx === currentDayIndex;
                const targetMet = mins >= 480;
                const fillClass = isToday ? 'today-bar' : targetMet ? 'target-met' : '';

                return (
                  <div key={day} className="tl-bar-col">
                    <div
                      className={`tl-bar-fill ${fillClass}`}
                      style={{ height: `${heightPercent}%` }}
                      title={`${day}: ${formatMinutes(mins)}`}
                    >
                      <div className="tl-bar-val">
                        {mins > 0 ? `${(mins / 60).toFixed(1)}h` : '0'}
                      </div>
                    </div>
                    <div
                      className="tl-bar-day"
                      style={isToday ? { color: '#452d73', fontWeight: 700 } : undefined}
                    >
                      {day}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* LOG WORK SESSION FORM */}
          <div className="tl-form-card">
            <h4>➕ Log Work Session</h4>
            <form onSubmit={handleSubmit}>
              <div className="tl-form-grid">
                <div className="tl-input-group">
                  <label>Date *</label>
                  <input
                    type="date"
                    value={form.date}
                    onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
                    required
                  />
                </div>

                <div className="tl-input-group">
                  <label>Project Name *</label>
                  <input
                    type="text"
                    placeholder="e.g. Company Portal"
                    value={form.project}
                    onChange={(e) => setForm((p) => ({ ...p, project: e.target.value }))}
                    required
                  />
                </div>

                <div className="tl-input-group">
                  <label>Task / Activity *</label>
                  <input
                    type="text"
                    placeholder="e.g. Frontend Architecture"
                    value={form.task}
                    onChange={(e) => setForm((p) => ({ ...p, task: e.target.value }))}
                    required
                  />
                </div>

                <div className="tl-input-group">
                  <label>Category *</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                    required
                  >
                    <option value="Development">Development</option>
                    <option value="Design">UI/UX Design</option>
                    <option value="Meeting">Meeting / Standup</option>
                    <option value="Code Review">Code Review</option>
                    <option value="QA">QA &amp; Testing</option>
                    <option value="Planning">Planning &amp; Ops</option>
                  </select>
                </div>

                <div className="tl-input-group">
                  <label>Start Time</label>
                  <input
                    type="time"
                    value={form.startTime}
                    onChange={(e) => setForm((p) => ({ ...p, startTime: e.target.value }))}
                  />
                </div>

                <div className="tl-input-group">
                  <label>End Time</label>
                  <input
                    type="time"
                    value={form.endTime}
                    onChange={(e) => setForm((p) => ({ ...p, endTime: e.target.value }))}
                  />
                </div>

                <div className="tl-input-group">
                  <label>Break (Mins)</label>
                  <input
                    type="number"
                    min="0"
                    value={form.breakMinutes}
                    onChange={(e) => setForm((p) => ({ ...p, breakMinutes: e.target.value }))}
                  />
                </div>

                <div
                  className="tl-input-group"
                  style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingBottom: '8px' }}
                >
                  <input
                    type="checkbox"
                    id="logBillable"
                    checked={form.billable}
                    onChange={(e) => setForm((p) => ({ ...p, billable: e.target.checked }))}
                    style={{ width: 'auto', cursor: 'pointer' }}
                  />
                  <label htmlFor="logBillable" style={{ marginBottom: 0, cursor: 'pointer' }}>
                    Billable Session
                  </label>
                </div>

                <div className="tl-input-group" style={{ gridColumn: '1 / -1' }}>
                  <label>Work Notes / Deliverables</label>
                  <input
                    type="text"
                    placeholder="Summary of accomplishments or commits..."
                    value={form.notes}
                    onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                  />
                </div>

                <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
                  <button type="submit" className="tl-submit-btn">
                    ✓ Save Time Log
                  </button>
                </div>
              </div>
            </form>
          </div>

          {/* TOOLBAR */}
          <div className="tl-table-toolbar">
            <div className="tl-filter-group">
              <input
                type="text"
                className="tl-search"
                placeholder="Search project, task or notes..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <select
                className="tl-select-filter"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="all">All Categories</option>
                <option value="Development">Development</option>
                <option value="Design">Design</option>
                <option value="Meeting">Meeting</option>
                <option value="Code Review">Code Review</option>
                <option value="QA">QA &amp; Testing</option>
              </select>
            </div>

            <button type="button" className="tl-btn-export" onClick={handleExportCSV}>
              📥 Export CSV Report
            </button>
          </div>

          {/* DATA TABLE */}
          <div className="tl-table-wrap">
            <table className="tl-data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Project &amp; Task</th>
                  <th>Category</th>
                  <th>Time Interval</th>
                  <th>Duration</th>
                  <th>Break</th>
                  <th>Type</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredLogs.map((log) => (
                  <tr key={log.id}>
                    <td>
                      <strong>{log.date}</strong>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, color: '#1e293b' }}>{log.project}</div>
                      <div style={{ fontSize: '12.5px', color: '#64748b' }}>{log.task}</div>
                    </td>
                    <td>
                      <span className={`cat-badge ${getCategoryBadgeClass(log.category)}`}>
                        {log.category}
                      </span>
                    </td>
                    <td>
                      {log.startTime || '-'} - {log.endTime || '-'}
                    </td>
                    <td>
                      <strong>{formatMinutes(log.durationMinutes)}</strong>
                    </td>
                    <td>{log.breakMinutes ? `${log.breakMinutes}m` : '0m'}</td>
                    <td>
                      <span className={`status-pill ${log.billable ? 'billable' : 'non-billable'}`}>
                        {log.billable ? '✓ Billable' : 'Internal'}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="tl-btn-del"
                        onClick={() => handleDelete(log.id)}
                      >
                        ✕ Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {filteredLogs.length === 0 && (
            <div className="tl-empty-state">
              🔍 No time logs found matching your filter criteria.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
