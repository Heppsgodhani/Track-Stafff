import React, { useState, useEffect, useCallback } from 'react';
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
  const adminCompanyEmail = (user?.companyEmail || user?.email || '').trim().toLowerCase();
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadAttendance = useCallback(async () => {
    setLoading(true);
    try {
      const query = adminCompanyEmail
        ? `?companyEmail=${encodeURIComponent(adminCompanyEmail)}`
        : '';
      const data = await apiRequest(`/attendance/all${query}`);
      setRecords(Array.isArray(data) ? data : []);
    } catch (e) {
      setRecords([]);
    } finally {
      setLoading(false);
    }
  }, [adminCompanyEmail]);

  useEffect(() => {
    loadAttendance();
  }, [loadAttendance]);

  const activeNowCount = records.filter((r) => r.mode === 'working').length;
  const totalActiveMs = records.reduce((acc, r) => acc + (r.activeMs || 0), 0);
  const totalBreakMs = records.reduce((acc, r) => acc + (r.breakMs || 0), 0);
  const presentRecords = records.filter((r) => (r.activeMs || 0) > 0).length;
  const avgActiveMs = presentRecords > 0 ? totalActiveMs / presentRecords : 0;

  return (
    <div className="tab-content">
      <div className="page-header">Company Attendance Management</div>
      <div className="white-card">
        <div className="tl-stats-grid">
          <div className="tl-stat-card">
            <div className="tl-stat-icon purple">⚡</div>
            <div className="tl-stat-info">
              <div className="stat-val">{activeNowCount}</div>
              <div className="stat-lbl">Working Live Now</div>
            </div>
          </div>
          <div className="tl-stat-card">
            <div className="tl-stat-icon green">⏱️</div>
            <div className="tl-stat-info">
              <div className="stat-val">{formatDuration(totalActiveMs)}</div>
              <div className="stat-lbl">Total Team Active Hours</div>
            </div>
          </div>
          <div className="tl-stat-card">
            <div className="tl-stat-icon amber">☕</div>
            <div className="tl-stat-info">
              <div className="stat-val">{formatDuration(totalBreakMs)}</div>
              <div className="stat-lbl">Total Team Break Duration</div>
            </div>
          </div>
          <div className="tl-stat-card">
            <div className="tl-stat-icon blue">📊</div>
            <div className="tl-stat-info">
              <div className="stat-val">{formatDuration(avgActiveMs)}</div>
              <div className="stat-lbl">Average Shift Duration</div>
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '12px'
          }}
        >
          <h3 style={{ margin: 0, color: '#452d73' }}>Employee Attendance Log</h3>
          <button type="button" className="btn btn-secondary btn-sm" onClick={loadAttendance}>
            ↻ Refresh
          </button>
        </div>

        <table className="data-table">
          <thead>
            <tr>
              <th>Employee</th>
              <th>Department</th>
              <th>Date</th>
              <th>Active Time</th>
              <th>Break Time</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="6" style={{ textAlign: 'center', color: '#64748b' }}>
                  Loading attendance records...
                </td>
              </tr>
            ) : records.length === 0 ? (
              <tr>
                <td colSpan="6" style={{ textAlign: 'center', color: '#64748b' }}>
                  No employee attendance records logged yet.
                </td>
              </tr>
            ) : (
              records.map((rec) => (
                <tr key={rec._id || `${rec.userEmail}-${rec.date}`}>
                  <td>
                    <strong>{rec.employeeName || rec.userEmail || 'Employee'}</strong>
                    {rec.userEmail && (
                      <div style={{ fontSize: '12px', color: '#64748b' }}>{rec.userEmail}</div>
                    )}
                  </td>
                  <td>{rec.department || 'General'}</td>
                  <td>
                    <strong>{rec.date}</strong>
                  </td>
                  <td>{formatDuration(rec.activeMs)}</td>
                  <td>{formatDuration(rec.breakMs)}</td>
                  <td>
                    <span className={`badge ${rec.activeMs > 0 || rec.mode !== 'idle' ? 'approved' : 'pending'}`}>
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
