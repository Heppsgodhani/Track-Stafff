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
  const adminCompanyEmail = (user?.companyEmail || user?.email || '').trim().toLowerCase();

  const [logs, setLogs] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const todayISO = new Date().toISOString().split('T')[0];

  const fetchLogs = useCallback(async () => {
    try {
      const query = adminCompanyEmail
        ? `?companyEmail=${encodeURIComponent(adminCompanyEmail)}`
        : '';
      const data = await apiRequest(`/timelogs${query}`);
      if (Array.isArray(data)) {
        setLogs(data);
      }
    } catch (err) {
      setLogs([]);
    }
  }, [adminCompanyEmail]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  let totalMinutes = 0;
  let totalBreakMinutes = 0;
  let billableMinutes = 0;
  logs.forEach((l) => {
    totalMinutes += l.durationMinutes || 0;
    totalBreakMinutes += l.breakMinutes || 0;
    if (l.billable) billableMinutes += l.durationMinutes || 0;
  });

  const todayMinutes = logs
    .filter((l) => l.date === todayISO)
    .reduce((acc, l) => acc + (l.durationMinutes || 0), 0);

  const billablePercent =
    totalMinutes > 0 ? Math.min(100, Math.round((billableMinutes / totalMinutes) * 100)) : 0;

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

  const filteredLogs = logs.filter((log) => {
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      (log.project || '').toLowerCase().includes(q) ||
      (log.task || '').toLowerCase().includes(q) ||
      (log.userEmail || '').toLowerCase().includes(q) ||
      (log.notes && log.notes.toLowerCase().includes(q));
    const matchesCat = categoryFilter === 'all' || log.category === categoryFilter;
    return matchesSearch && matchesCat;
  });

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
    if (filteredLogs.length === 0) {
      showToast('No time logs available to export.', 'info');
      return;
    }

    const headers = [
      'Log ID', 'Employee Email', 'Date', 'Project', 'Task', 'Category',
      'Start Time', 'End Time', 'Duration (Minutes)', 'Break (Minutes)', 'Billable', 'Notes'
    ];
    const rows = filteredLogs.map((l) => [
      `"${l.id}"`,
      `"${l.userEmail || ''}"`,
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
    link.setAttribute('download', `Company_Timesheet_Report_${todayISO}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Company timesheet report exported successfully!', 'info');
  };

  return (
    <div className="tab-content">
      <div
        className="page-header"
        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px' }}
      >
        <div>
          <div>Team Time Logs &amp; Timesheets</div>
          <div style={{ fontSize: '14px', fontWeight: 'normal', color: '#e9e1ff', marginTop: '4px' }}>
            Monitor employee work logs, project hours, and billable time across your company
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
                <div className="stat-lbl">Total Team Logged</div>
                <div className="tl-progress-bar">
                  <div className="tl-progress-fill" style={{ width: `${billablePercent}%` }}></div>
                </div>
              </div>
            </div>

            <div className="tl-stat-card">
              <div className="tl-stat-icon green">⚡</div>
              <div className="tl-stat-info">
                <div className="stat-val">{formatMinutes(todayMinutes)}</div>
                <div className="stat-lbl">Today&apos;s Team Logs</div>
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
                <div className="stat-val">{billablePercent}%</div>
                <div className="stat-lbl">Billable Ratio</div>
              </div>
            </div>
          </div>

          {/* WEEKLY HOURS CHART */}
          <div className="tl-chart-card">
            <div className="tl-chart-title">
              <span>📊 Company Daily Hours Breakdown</span>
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

          {/* TOOLBAR */}
          <div className="tl-table-toolbar">
            <div className="tl-filter-group">
              <input
                type="text"
                className="tl-search"
                placeholder="Search employee, project, task or notes..."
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
                  <th>Employee</th>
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
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan="9" style={{ textAlign: 'center', color: '#64748b', padding: '24px' }}>
                      No time logs found.
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((log) => (
                    <tr key={log.id}>
                      <td>
                        <strong>{log.date}</strong>
                      </td>
                      <td>
                        <span style={{ fontSize: '12.5px', color: '#475569' }}>
                          {log.userEmail || 'Team'}
                        </span>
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
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
