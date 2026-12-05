import React, { useState, useEffect } from 'react';
import { apiRequest } from '../client/src/services/api';
import { useAuth } from '../client/src/context/AuthContext';

function formatDuration(ms) {
  const mins = Math.floor((ms || 0) / 60000);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

export default function AttendanceManagementTab() {
  const { user } = useAuth();
  const userEmail = (user?.email || 'default@trackstaff.com').trim().toLowerCase();
  const [records, setRecords] = useState([]);

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const data = await apiRequest(`/attendance?userEmail=${encodeURIComponent(userEmail)}`);
        if (mounted && Array.isArray(data) && data.length > 0) {
          setRecords(data);
          return;
        }
      } catch (e) {}

      // Fallback from per-user localStorage timeHistory2
      try {
        const hist =
          JSON.parse(localStorage.getItem(`timeHistory2:${userEmail}`)) ||
          JSON.parse(localStorage.getItem('timeHistory2')) ||
          {};
        const rows = Object.keys(hist)
          .sort()
          .reverse()
          .map((date) => ({
            date,
            activeMs: hist[date].a || 0,
            breakMs: hist[date].b || 0,
            mode: 'idle'
          }));
        if (mounted) setRecords(rows);
      } catch (e) {}
    }
    load();
    return () => { mounted = false; };
  }, [userEmail]);

  const presentDays = records.filter((r) => (r.activeMs || 0) > 0).length;
  const totalActiveMs = records.reduce((acc, r) => acc + (r.activeMs || 0), 0);
  const totalBreakMs = records.reduce((acc, r) => acc + (r.breakMs || 0), 0);
  const avgActiveMs = presentDays > 0 ? totalActiveMs / presentDays : 0;

  return (
    <div className="tab-content">
      <div className="page-header">Attendance Management</div>
      <div className="white-card">
        <div className="tl-stats-grid">
          <div className="tl-stat-card">
            <div className="tl-stat-icon purple">🗓️</div>
            <div className="tl-stat-info">
              <div className="stat-val">{presentDays}</div>
              <div className="stat-lbl">Days Active Logged</div>
            </div>
          </div>
          <div className="tl-stat-card">
            <div className="tl-stat-icon green">⏱️</div>
            <div className="tl-stat-info">
              <div className="stat-val">{formatDuration(totalActiveMs)}</div>
              <div className="stat-lbl">Total Active Hours</div>
            </div>
          </div>
          <div className="tl-stat-card">
            <div className="tl-stat-icon amber">☕</div>
            <div className="tl-stat-info">
              <div className="stat-val">{formatDuration(totalBreakMs)}</div>
              <div className="stat-lbl">Total Break Duration</div>
            </div>
          </div>
          <div className="tl-stat-card">
            <div className="tl-stat-icon blue">📊</div>
            <div className="tl-stat-info">
              <div className="stat-val">{formatDuration(avgActiveMs)}</div>
              <div className="stat-lbl">Average Daily Work</div>
            </div>
          </div>
        </div>

        <h3 style={{ marginBottom: '12px', color: '#452d73' }}>Daily Attendance Log</h3>
        <table className="data-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Active Time</th>
              <th>Break Time</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {records.length === 0 ? (
              <tr>
                <td colSpan="4" style={{ textAlign: 'center', color: '#64748b' }}>
                  No attendance entries recorded yet. Start the work timer on your Dashboard to begin tracking.
                </td>
              </tr>
            ) : (
              records.map((rec) => (
                <tr key={rec.date}>
                  <td><strong>{rec.date}</strong></td>
                  <td>{formatDuration(rec.activeMs)}</td>
                  <td>{formatDuration(rec.breakMs)}</td>
                  <td>
                    <span className={`badge ${rec.activeMs > 0 ? 'approved' : 'pending'}`}>
                      {rec.mode === 'working'
                        ? 'Working Now'
                        : rec.mode === 'break'
                        ? 'On Break'
                        : rec.activeMs > 0
                        ? 'Present'
                        : 'No Activity'}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
