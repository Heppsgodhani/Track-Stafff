import React, { useState, useEffect, useCallback } from 'react';
import { apiRequest } from '../client/src/services/api';
import { useAuth } from '../client/src/context/AuthContext';
import { useToast } from '../client/src/context/ToastContext';

export default function LeaveManagementTab() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({
    type: 'Casual Leave',
    from: '',
    to: '',
    reason: ''
  });

  const fetchLeaves = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const query = user?.email
        ? `?userEmail=${encodeURIComponent(user.email.trim().toLowerCase())}`
        : '';
      const data = await apiRequest(`/leaves${query}`);
      setLeaves(Array.isArray(data) ? data : []);
    } catch (err) {
      if (!silent) {
        try {
          const local = JSON.parse(localStorage.getItem('userLeaves')) || [];
          setLeaves(local);
        } catch (e) {
          setLeaves([]);
        }
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [user?.email]);

  useEffect(() => {
    fetchLeaves();
    const poll = setInterval(() => fetchLeaves(true), 5000);
    return () => clearInterval(poll);
  }, [fetchLeaves]);

  const openDatePicker = (e) => {
    try {
      if (typeof e.currentTarget.showPicker === 'function') {
        e.currentTarget.showPicker();
      }
    } catch (err) {}
  };

  const handleFromDateChange = (val) => {
    setForm((p) => ({
      ...p,
      from: val,
      to: p.to && val && p.to < val ? val : p.to
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.from || !form.to) {
      showToast('Please select both From Date and To Date.', 'danger');
      return;
    }
    if (form.to < form.from) {
      showToast('To Date cannot be earlier than From Date.', 'danger');
      return;
    }

    try {
      const created = await apiRequest('/leaves', {
        method: 'POST',
        body: JSON.stringify({
          userEmail: user?.email || '',
          userName: user?.fullName || '',
          companyEmail: user?.companyEmail || '',
          ...form
        })
      });
      setLeaves((prev) => [created, ...prev]);
      setForm({ type: 'Casual Leave', from: '', to: '', reason: '' });
      showToast('Leave request submitted to Admin!', 'success');
    } catch (err) {
      const fallback = { _id: Date.now().toString(), ...form, status: 'Pending' };
      const next = [fallback, ...leaves];
      setLeaves(next);
      localStorage.setItem('userLeaves', JSON.stringify(next));
      setForm({ type: 'Casual Leave', from: '', to: '', reason: '' });
      showToast('Leave request saved locally.', 'info');
    }
  };

  return (
    <div className="tab-content">
      <div className="page-header">Leave Management</div>
      <div className="white-card">
        <h3 style={{ marginBottom: '18px', color: '#452d73' }}>Apply for Leave</h3>
        <form className="leave-form" onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="leave-type">Leave Type</label>
            <select
              id="leave-type"
              value={form.type}
              onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))}
              required
            >
              <option value="Casual Leave">Casual Leave</option>
              <option value="Sick Leave">Sick Leave</option>
              <option value="Emergency Leave">Emergency Leave</option>
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="leave-from-date">From Date</label>
            <input
              id="leave-from-date"
              type="date"
              value={form.from}
              onClick={openDatePicker}
              onChange={(e) => handleFromDateChange(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="leave-to-date">To Date</label>
            <input
              id="leave-to-date"
              type="date"
              value={form.to}
              min={form.from || undefined}
              onClick={openDatePicker}
              onChange={(e) => setForm((p) => ({ ...p, to: e.target.value }))}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="leave-reason">Reason</label>
            <input
              id="leave-reason"
              type="text"
              value={form.reason}
              onChange={(e) => setForm((p) => ({ ...p, reason: e.target.value }))}
              placeholder="Enter reason..."
              required
            />
          </div>

          <button type="submit" className="submit-btn">
            Apply Leave
          </button>
        </form>

        <h3 style={{ marginBottom: '12px', color: '#452d73' }}>My Leave Requests</h3>
        <table className="data-table">
          <thead>
            <tr>
              <th>Leave Type</th>
              <th>From</th>
              <th>To</th>
              <th>Reason</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="5" style={{ textAlign: 'center', color: '#777' }}>
                  Loading leave requests...
                </td>
              </tr>
            ) : leaves.length === 0 ? (
              <tr>
                <td colSpan="5" style={{ textAlign: 'center', color: '#777' }}>
                  There are no leave requests at the moment..
                </td>
              </tr>
            ) : (
              leaves.map((l) => {
                const statusText = l.status || 'Pending';
                const badgeClass = statusText.toLowerCase();
                return (
                  <tr key={l._id || `${l.from}-${l.reason}`}>
                    <td>{l.type}</td>
                    <td>{l.from}</td>
                    <td>{l.to}</td>
                    <td>{l.reason}</td>
                    <td>
                      <span className={`badge ${badgeClass}`}>{statusText}</span>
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
