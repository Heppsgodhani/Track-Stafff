import React, { useState, useEffect, useCallback } from 'react';
import { apiRequest } from '../client/src/services/api';
import { useAuth } from '../client/src/context/AuthContext';
import { useToast } from '../client/src/context/ToastContext';

export default function LeaveManagementTab() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const adminCompanyEmail = (user?.companyEmail || user?.email || '').trim().toLowerCase();

  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');

  const fetchLeaves = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const query = adminCompanyEmail
        ? `?companyEmail=${encodeURIComponent(adminCompanyEmail)}`
        : '';
      const data = await apiRequest(`/leaves${query}`);
      setLeaves(Array.isArray(data) ? data : []);
    } catch (err) {
      if (!silent) setLeaves([]);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [adminCompanyEmail]);

  useEffect(() => {
    fetchLeaves();
    const poll = setInterval(() => fetchLeaves(true), 5000);
    return () => clearInterval(poll);
  }, [fetchLeaves]);

  const handleStatusChange = async (id, status) => {
    try {
      const updated = await apiRequest(`/leaves/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });
      setLeaves((prev) => prev.map((l) => (l._id === id ? updated : l)));
      showToast(`Leave marked as ${status}`, 'info');
    } catch (err) {
      showToast(err.message || 'Could not update leave status', 'danger');
    }
  };

  const handleDelete = async (id) => {
    try {
      await apiRequest(`/leaves/${id}`, { method: 'DELETE' });
      setLeaves((prev) => prev.filter((l) => l._id !== id));
      showToast('Leave request removed.', 'danger');
    } catch (err) {
      showToast(err.message || 'Could not delete leave request', 'danger');
    }
  };

  const filteredLeaves = leaves.filter((l) =>
    statusFilter === 'all' ? true : (l.status || '').toLowerCase() === statusFilter
  );

  const pendingCount = leaves.filter((l) => l.status === 'Pending').length;
  const approvedCount = leaves.filter((l) => l.status === 'Approved').length;
  const rejectedCount = leaves.filter((l) => l.status === 'Rejected').length;

  return (
    <div className="tab-content">
      <div className="page-header">Company Leave Management</div>
      <div className="white-card">
        <div className="tl-stats-grid" style={{ marginBottom: '22px' }}>
          <div className="tl-stat-card">
            <div className="tl-stat-icon purple">📋</div>
            <div className="tl-stat-info">
              <div className="stat-val">{leaves.length}</div>
              <div className="stat-lbl">Total Requests</div>
            </div>
          </div>
          <div className="tl-stat-card">
            <div className="tl-stat-icon amber">⏳</div>
            <div className="tl-stat-info">
              <div className="stat-val">{pendingCount}</div>
              <div className="stat-lbl">Pending Approval</div>
            </div>
          </div>
          <div className="tl-stat-card">
            <div className="tl-stat-icon green">✅</div>
            <div className="tl-stat-info">
              <div className="stat-val">{approvedCount}</div>
              <div className="stat-lbl">Approved</div>
            </div>
          </div>
          <div className="tl-stat-card">
            <div className="tl-stat-icon blue">✖️</div>
            <div className="tl-stat-info">
              <div className="stat-val">{rejectedCount}</div>
              <div className="stat-lbl">Rejected</div>
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
            marginBottom: '14px'
          }}
        >
          <h3 style={{ color: '#452d73', margin: 0 }}>Employee Leave Requests</h3>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <select
              className="filter-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
            <button type="button" className="btn btn-secondary btn-sm" onClick={fetchLeaves}>
              ↻ Refresh
            </button>
          </div>
        </div>

        <table className="data-table">
          <thead>
            <tr>
              <th>Employee</th>
              <th>Leave Type</th>
              <th>From</th>
              <th>To</th>
              <th>Reason</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="7" style={{ textAlign: 'center', color: '#777' }}>
                  Loading leave requests...
                </td>
              </tr>
            ) : filteredLeaves.length === 0 ? (
              <tr>
                <td colSpan="7" style={{ textAlign: 'center', color: '#777' }}>
                  No leave requests found for your company.
                </td>
              </tr>
            ) : (
              filteredLeaves.map((l) => {
                const badgeClass = (l.status || 'pending').toLowerCase();
                return (
                  <tr key={l._id || `${l.from}-${l.reason}`}>
                    <td>
                      <strong>{l.userName || l.userEmail || 'Employee'}</strong>
                      {l.userEmail && (
                        <div style={{ fontSize: '12px', color: '#64748b' }}>{l.userEmail}</div>
                      )}
                    </td>
                    <td>{l.type}</td>
                    <td>{l.from}</td>
                    <td>{l.to}</td>
                    <td>{l.reason}</td>
                    <td>
                      <span className={`badge ${badgeClass}`}>{l.status}</span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                        {l.status === 'Pending' && l._id ? (
                          <>
                            <button
                              type="button"
                              style={{
                                background: '#10b981',
                                color: '#fff',
                                border: 'none',
                                padding: '6px 12px',
                                borderRadius: '6px',
                                fontSize: '12.5px',
                                fontWeight: 600,
                                cursor: 'pointer'
                              }}
                              onClick={() => handleStatusChange(l._id, 'Approved')}
                            >
                              ✓ Approve
                            </button>
                            <button
                              type="button"
                              style={{
                                background: '#ef4444',
                                color: '#fff',
                                border: 'none',
                                padding: '6px 12px',
                                borderRadius: '6px',
                                fontSize: '12.5px',
                                fontWeight: 600,
                                cursor: 'pointer'
                              }}
                              onClick={() => handleStatusChange(l._id, 'Rejected')}
                            >
                              ✕ Reject
                            </button>
                          </>
                        ) : (
                          l._id && (
                            <select
                              className="filter-select"
                              value={l.status}
                              onChange={(e) => handleStatusChange(l._id, e.target.value)}
                              style={{ padding: '4px 8px', fontSize: '12.5px' }}
                              title="Update leave status"
                            >
                              <option value="Pending">Pending</option>
                              <option value="Approved">Approved</option>
                              <option value="Rejected">Rejected</option>
                            </select>
                          )
                        )}
                        {l._id && (
                          <button
                            type="button"
                            className="tl-btn-del"
                            onClick={() => handleDelete(l._id)}
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
