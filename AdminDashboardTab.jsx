import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../client/src/context/AuthContext';
import { useToast } from '../client/src/context/ToastContext';
import { apiRequest } from '../client/src/services/api';
import '../client/src/styles/dashboard-fancy.css';
import '../client/src/styles/admin-dashboard.css';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function fmt(ms) {
  const s = Math.max(0, Math.floor((ms || 0) / 1000));
  return `${pad(Math.floor(s / 3600))} : ${pad(Math.floor((s % 3600) / 60))} : ${pad(s % 60)}`;
}

function fmtHMS(ms) {
  return fmt(ms).replace(/ /g, '');
}

function fmtHuman(ms) {
  const totalMin = Math.max(0, Math.floor((ms || 0) / 60000));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${h}h ${pad(m)}m`;
}

function formatINR(val) {
  if (val === null || val === undefined || isNaN(val)) return '₹0';
  return '₹' + Math.round(val).toLocaleString('en-IN');
}

function fmtWallClock(d) {
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function fmtFullDate(d) {
  return d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}

function getLiveTimings(rec, todayKey, nowTs) {
  const baseActive = Number(rec.activeMs) || 0;
  const baseBreak = Number(rec.breakMs) || 0;
  if (rec.date !== todayKey) {
    return { activeMs: baseActive, breakMs: baseBreak };
  }
  const delta = Math.max(0, nowTs - (Number(rec.lastTs) || nowTs));
  if (rec.mode === 'working') {
    return { activeMs: baseActive + delta, breakMs: baseBreak };
  }
  if (rec.mode === 'break') {
    return { activeMs: baseActive, breakMs: baseBreak + delta };
  }
  return { activeMs: baseActive, breakMs: baseBreak };
}

function shortEmployeeName(name) {
  if (!name) return 'Emp';
  const first = name.trim().split(/\s+/)[0];
  return first.length > 10 ? `${first.slice(0, 9)}…` : first;
}

export default function AdminDashboardTab() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [nowDate, setNowDate] = useState(() => new Date());
  const [team, setTeam] = useState([]);
  const [registeredEmployees, setRegisteredEmployees] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [salaries, setSalaries] = useState([]);
  const [timeLogs, setTimeLogs] = useState([]);
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingLeaveId, setUpdatingLeaveId] = useState(null);

  const [viewMonth, setViewMonth] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });
  const [selectedKey, setSelectedKey] = useState(() => dayKey(new Date()));
  const [employeeFilter, setEmployeeFilter] = useState('all');

  useEffect(() => {
    const timer = setInterval(() => setNowDate(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const adminCompanyEmail = (user?.companyEmail || user?.email || '').trim().toLowerCase();
  const companyQuery = adminCompanyEmail
    ? `?companyEmail=${encodeURIComponent(adminCompanyEmail)}`
    : '';

  const fetchLiveAttendance = useCallback(async () => {
    const [attRes, empRes] = await Promise.allSettled([
      apiRequest(`/attendance/all${companyQuery}`),
      apiRequest(`/attendance/employees${companyQuery}`)
    ]);
    if (attRes.status === 'fulfilled' && Array.isArray(attRes.value)) {
      setAttendanceRecords(attRes.value);
    }
    if (empRes.status === 'fulfilled' && Array.isArray(empRes.value)) {
      setRegisteredEmployees(empRes.value);
    }
  }, [companyQuery]);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    const [teamRes, leavesRes, salariesRes, logsRes, attRes, empRes] = await Promise.allSettled([
      apiRequest(`/team${companyQuery}`),
      apiRequest(`/leaves${companyQuery}`),
      apiRequest(`/salaries${companyQuery}`),
      apiRequest(`/timelogs${companyQuery}`),
      apiRequest(`/attendance/all${companyQuery}`),
      apiRequest(`/attendance/employees${companyQuery}`)
    ]);

    if (teamRes.status === 'fulfilled' && Array.isArray(teamRes.value)) {
      setTeam(teamRes.value);
    }
    if (leavesRes.status === 'fulfilled' && Array.isArray(leavesRes.value)) {
      setLeaves(leavesRes.value);
    }
    if (salariesRes.status === 'fulfilled' && Array.isArray(salariesRes.value)) {
      setSalaries(salariesRes.value);
    }
    if (logsRes.status === 'fulfilled' && Array.isArray(logsRes.value)) {
      setTimeLogs(logsRes.value);
    }
    if (attRes.status === 'fulfilled' && Array.isArray(attRes.value)) {
      setAttendanceRecords(attRes.value);
    }
    if (empRes.status === 'fulfilled' && Array.isArray(empRes.value)) {
      setRegisteredEmployees(empRes.value);
    }
    setLoading(false);
  }, [companyQuery]);

  useEffect(() => {
    loadOverview();
    const pollTimer = setInterval(fetchLiveAttendance, 3000);
    return () => clearInterval(pollTimer);
  }, [loadOverview, fetchLiveAttendance]);

  const handleLeaveDecision = async (id, status) => {
    setUpdatingLeaveId(id);
    try {
      const updated = await apiRequest(`/leaves/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });
      setLeaves((prev) => prev.map((item) => (item._id === id ? updated : item)));
      showToast(`Leave request ${status.toLowerCase()}.`, status === 'Approved' ? 'success' : 'info');
    } catch (err) {
      showToast(err.message || 'Unable to update leave status.', 'error');
    } finally {
      setUpdatingLeaveId(null);
    }
  };

  const goToTab = (tabId) => {
    try {
      sessionStorage.setItem('activePortalTabId', tabId);
    } catch (e) {}
    navigate(`/portal/${tabId}`);
  };

  const handlePrevMonth = () => {
    setViewMonth((prev) =>
      prev.month === 0 ? { year: prev.year - 1, month: 11 } : { year: prev.year, month: prev.month - 1 }
    );
  };

  const handleNextMonth = () => {
    setViewMonth((prev) =>
      prev.month === 11 ? { year: prev.year + 1, month: 0 } : { year: prev.year, month: prev.month + 1 }
    );
  };

  const handleJumpToday = () => {
    const d = new Date();
    setViewMonth({ year: d.getFullYear(), month: d.getMonth() });
    setSelectedKey(dayKey(d));
  };

  const hour = nowDate.getHours();
  const wish = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';
  const adminName = user?.fullName || 'Administrator';
  const companyLabel = user?.companyName || 'Admin Control Center';
  const todayKey = dayKey(nowDate);
  const nowTs = nowDate.getTime();

  // Employee list for filter dropdown (all registered employee IDs + team + attendance)
  const employeeOptions = useMemo(() => {
    const map = new Map();
    registeredEmployees.forEach((emp) => {
      if (!emp.email) return;
      const email = emp.email.trim().toLowerCase();
      map.set(email, emp.name || email);
    });
    team.forEach((m) => {
      if (!m.email) return;
      const email = m.email.trim().toLowerCase();
      if (!map.has(email)) map.set(email, m.name || email);
    });
    attendanceRecords.forEach((rec) => {
      if (!rec.userEmail) return;
      const email = rec.userEmail.trim().toLowerCase();
      if (!map.has(email)) {
        map.set(email, rec.employeeName || email);
      }
    });
    return Array.from(map.entries())
      .map(([email, name]) => ({ email, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [registeredEmployees, team, attendanceRecords]);

  // Filter attendance records by selected employee
  const filteredAttendance = useMemo(() => {
    if (employeeFilter === 'all') return attendanceRecords;
    return attendanceRecords.filter(
      (rec) => (rec.userEmail || '').trim().toLowerCase() === employeeFilter
    );
  }, [attendanceRecords, employeeFilter]);

  // Group attendance records by date (YYYY-MM-DD)
  const attendanceByDate = useMemo(() => {
    const map = {};
    filteredAttendance.forEach((rec) => {
      if (!rec.date) return;
      if (!map[rec.date]) map[rec.date] = [];
      map[rec.date].push(rec);
    });
    Object.keys(map).forEach((dateStr) => {
      map[dateStr].sort((a, b) => {
        const order = { working: 0, break: 1, idle: 2 };
        const diff = (order[a.mode] ?? 2) - (order[b.mode] ?? 2);
        if (diff !== 0) return diff;
        return (b.activeMs || 0) - (a.activeMs || 0);
      });
    });
    return map;
  }, [filteredAttendance]);

  // Live counts for today across all employees
  const liveTodayCounts = useMemo(() => {
    const todayRecs = attendanceRecords.filter((r) => r.date === todayKey);
    const workingCount = todayRecs.filter((r) => r.mode === 'working').length;
    const breakCount = todayRecs.filter((r) => r.mode === 'break').length;
    const clockedCount = todayRecs.filter((r) => (r.activeMs || 0) > 0 || r.mode !== 'idle').length;
    return { workingCount, breakCount, clockedCount };
  }, [attendanceRecords, todayKey]);

  // Calendar grid cells for viewMonth
  const { year: y, month: m } = viewMonth;
  const calendarCells = useMemo(() => {
    const first = new Date(y, m, 1).getDay();
    const dim = new Date(y, m + 1, 0).getDate();
    const prevDays = new Date(y, m, 0).getDate();
    const total = Math.ceil((first + dim) / 7) * 7;

    const cells = [];
    for (let i = 0; i < total; i++) {
      let dayNum;
      let other = false;
      let dateStr = '';

      if (i < first) {
        dayNum = prevDays - first + i + 1;
        other = true;
      } else if (i >= first + dim) {
        dayNum = i - first - dim + 1;
        other = true;
      } else {
        dayNum = i - first + 1;
        dateStr = `${y}-${pad(m + 1)}-${pad(dayNum)}`;
      }

      const dayRecs = !other && dateStr ? attendanceByDate[dateStr] || [] : [];
      cells.push({
        key: i,
        dayNum,
        other,
        dateStr,
        isToday: !other && dateStr === todayKey,
        records: dayRecs
      });
    }
    return cells;
  }, [y, m, attendanceByDate, todayKey]);

  const selectedDateObj = useMemo(() => {
    const [sy, sm, sd] = selectedKey.split('-').map(Number);
    if (!sy || !sm || !sd) return new Date();
    return new Date(sy, sm - 1, sd);
  }, [selectedKey]);

  // Selected day's employee rows (for Today, also list all registered employee IDs even before clocking in)
  const selectedDayRows = useMemo(() => {
    const empMeta = new Map();
    registeredEmployees.forEach((emp) => {
      if (!emp.email) return;
      empMeta.set(emp.email.trim().toLowerCase(), emp);
    });
    team.forEach((member) => {
      if (!member.email) return;
      const email = member.email.trim().toLowerCase();
      if (!empMeta.has(email)) {
        empMeta.set(email, {
          email,
          employeeId: member.id || '',
          name: member.name || email,
          department: member.department || 'General',
          phone: member.phone || ''
        });
      }
    });

    const logged = attendanceByDate[selectedKey] || [];
    const loggedEmails = new Set(logged.map((r) => (r.userEmail || '').trim().toLowerCase()));

    const rows = logged.map((rec) => {
      const live = getLiveTimings(rec, todayKey, nowTs);
      const emailKey = (rec.userEmail || '').trim().toLowerCase();
      const meta = empMeta.get(emailKey);
      return {
        key: rec._id || `${rec.userEmail}-${rec.date}`,
        employeeId: rec.employeeId || meta?.employeeId || '',
        employeeName: rec.employeeName || meta?.name || rec.userEmail,
        userEmail: rec.userEmail,
        companyEmail: (rec.companyEmail || meta?.companyEmail || '').trim().toLowerCase(),
        phone: meta?.phone || '',
        department: rec.department || meta?.department || 'General',
        mode: rec.date === todayKey ? rec.mode || 'idle' : 'idle',
        activeMs: live.activeMs,
        breakMs: live.breakMs,
        lastTs: rec.lastTs || (rec.updatedAt ? new Date(rec.updatedAt).getTime() : null),
        hasLogged: true
      };
    });

    if (selectedKey === todayKey) {
      empMeta.forEach((emp, email) => {
        if (employeeFilter !== 'all' && email !== employeeFilter) return;
        if (loggedEmails.has(email)) return;
        rows.push({
          key: `emp-${emp.employeeId || email}`,
          employeeId: emp.employeeId || '',
          employeeName: emp.name || email,
          userEmail: email,
          companyEmail: (emp.companyEmail || '').trim().toLowerCase(),
          phone: emp.phone || '',
          department: emp.department || 'General',
          mode: 'offline',
          activeMs: 0,
          breakMs: 0,
          lastTs: null,
          hasLogged: false
        });
      });
    }

    rows.sort((a, b) => {
      const aLinked = adminCompanyEmail && a.companyEmail === adminCompanyEmail ? 0 : 1;
      const bLinked = adminCompanyEmail && b.companyEmail === adminCompanyEmail ? 0 : 1;
      if (aLinked !== bLinked) return aLinked - bLinked;
      const modeOrder = { working: 0, break: 1, idle: 2, offline: 3 };
      return (modeOrder[a.mode] ?? 3) - (modeOrder[b.mode] ?? 3);
    });

    return rows;
  }, [attendanceByDate, selectedKey, todayKey, nowTs, employeeFilter, registeredEmployees, team, adminCompanyEmail]);

  const stats = useMemo(() => {
    const activeMembers = team.filter((mItem) => mItem.status === 'active').length;
    const awayOrLeave = team.filter((mItem) => mItem.status === 'away' || mItem.status === 'leave').length;

    const pendingLeaves = leaves.filter((l) => l.status === 'Pending');
    const approvedLeaves = leaves.filter((l) => l.status === 'Approved').length;

    const totalNetPayroll = salaries.reduce((sum, s) => sum + (Number(s.netSalary) || 0), 0);
    const paidSalaries = salaries.filter((s) => s.paymentStatus === 'Paid').length;
    const pendingSalaries = salaries.filter((s) => s.paymentStatus !== 'Paid').length;

    const totalMinutes = timeLogs.reduce((sum, log) => sum + (Number(log.durationMinutes) || 0), 0);
    const totalHours = (totalMinutes / 60).toFixed(1);
    const billableCount = timeLogs.filter((log) => log.billable).length;

    const deptCounts = {};
    team.forEach((member) => {
      const dept = member.department || 'General';
      deptCounts[dept] = (deptCounts[dept] || 0) + 1;
    });
    const departments = Object.entries(deptCounts).sort((a, b) => b[1] - a[1]);

    return {
      activeMembers,
      awayOrLeave,
      pendingLeaves,
      approvedLeaves,
      totalNetPayroll,
      paidSalaries,
      pendingSalaries,
      totalHours,
      billableCount,
      departments
    };
  }, [team, leaves, salaries, timeLogs]);

  const leaveListToShow = useMemo(() => {
    if (stats.pendingLeaves.length > 0) return stats.pendingLeaves.slice(0, 5);
    return leaves.slice(0, 5);
  }, [leaves, stats.pendingLeaves]);

  return (
    <div className="tab-content dash-fancy admin-dash">
      {/* 1. ADMIN HERO */}
      <section className="df-hero">
        <div className="df-hero-orb df-hero-orb-1" />
        <div className="df-hero-orb df-hero-orb-2" />

        <div className="df-hero-top">
          <div className="df-greeting-wrap">
            <span className="df-date-eyebrow">
              <span>🛡️</span> {fmtFullDate(nowDate)}
            </span>
            <h1 className="df-greeting-title">
              {wish}, <span className="df-greeting-name">{adminName}</span>
            </h1>
          </div>

          <div className="df-hero-meta">
            <div className="ad-role-pill">
              <span>●</span> {companyLabel}
            </div>

            <div className="df-clock-pill">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
              <span>{fmtWallClock(nowDate)}</span>
            </div>
          </div>
        </div>

        <div className="ad-hero-actions">
          <button type="button" className="ad-quick-btn primary" onClick={() => goToTab('team')}>
            👥 Manage Team
          </button>
          <button type="button" className="ad-quick-btn" onClick={() => goToTab('salary')}>
            💳 Payroll &amp; Salaries
          </button>
          <button type="button" className="ad-quick-btn" onClick={() => goToTab('leave')}>
            📅 Leave Requests
          </button>
          <button type="button" className="ad-quick-btn" onClick={() => goToTab('timelogs')}>
            ⏳ Team Time Logs
          </button>
          <button type="button" className="ad-quick-btn" onClick={loadOverview}>
            ↻ Refresh Live Data
          </button>
        </div>
      </section>

      {/* 2. ADMIN KPI STRIP */}
      <section className="ad-kpi-grid">
        <div className="df-bento-card">
          <div className="df-bento-head">
            <span className="df-bento-title">Live Working Now</span>
            <span className="df-bento-icon emerald">⚡</span>
          </div>
          <div className="df-bento-stat">{liveTodayCounts.workingCount}</div>
          <div className="df-bento-sub">
            <strong>{liveTodayCounts.breakCount}</strong> on break ·{' '}
            <strong>{liveTodayCounts.clockedCount}</strong> active today
          </div>
        </div>

        <div className="df-bento-card">
          <div className="df-bento-head">
            <span className="df-bento-title">Total Employees</span>
            <span className="df-bento-icon purple">👥</span>
          </div>
          <div className="df-bento-stat">{employeeOptions.length}</div>
          <div className="df-bento-sub">
            <strong>{stats.activeMembers}</strong> active · <strong>{stats.awayOrLeave}</strong> away/leave
          </div>
        </div>

        <div className="df-bento-card">
          <div className="df-bento-head">
            <span className="df-bento-title">Pending Leaves</span>
            <span className="df-bento-icon amber">📅</span>
          </div>
          <div className="df-bento-stat">{stats.pendingLeaves.length}</div>
          <div className="df-bento-sub">
            <strong>{stats.approvedLeaves}</strong> approved · {leaves.length} total requests
          </div>
        </div>

        <div className="df-bento-card">
          <div className="df-bento-head">
            <span className="df-bento-title">Total Payroll</span>
            <span className="df-bento-icon sky">💳</span>
          </div>
          <div className="df-bento-stat">{formatINR(stats.totalNetPayroll)}</div>
          <div className="df-bento-sub">
            <strong>{stats.paidSalaries}</strong> paid · <strong>{stats.pendingSalaries}</strong> pending
          </div>
        </div>
      </section>

      {/* 3. ALL EMPLOYEES LIVE WORK TIMING CALENDAR */}
      <section className="df-cal-card">
        <div className="df-cal-header">
          <div className="df-cal-title-group">
            <h2 className="df-cal-title">
              {MONTHS[m]} {y} — Employee Work Timing
            </h2>
            <span className="ad-live-pill">
              <span className="ad-live-dot" />
              Live ({liveTodayCounts.workingCount} working)
            </span>
          </div>

          <div className="df-cal-controls">
            <select
              className="ad-emp-select"
              value={employeeFilter}
              onChange={(e) => setEmployeeFilter(e.target.value)}
              aria-label="Filter employee"
            >
              <option value="all">All Employees ({employeeOptions.length})</option>
              {employeeOptions.map((emp) => (
                <option key={emp.email} value={emp.email}>
                  {emp.name}
                </option>
              ))}
            </select>

            <button type="button" className="df-nav-btn" onClick={handlePrevMonth}>
              ← Prev
            </button>
            <button type="button" className="df-nav-btn is-today-btn" onClick={handleJumpToday}>
              Today
            </button>
            <button type="button" className="df-nav-btn" onClick={handleNextMonth}>
              Next →
            </button>
          </div>
        </div>

        <div className="df-cal-legend">
          <span className="df-legend-item">
            <span className="df-legend-swatch" style={{ background: '#10b981' }} />
            Working Live
          </span>
          <span className="df-legend-item">
            <span className="df-legend-swatch" style={{ background: '#f59e0b' }} />
            On Break
          </span>
          <span className="df-legend-item">
            <span className="df-legend-swatch" style={{ background: '#4f46e5' }} />
            Logged / Completed
          </span>
        </div>

        <div className="df-cal-weekdays">
          {WEEKDAYS.map((wd) => (
            <div key={wd} className="df-cal-weekday">
              {wd}
            </div>
          ))}
        </div>

        <div className="df-cal-grid">
          {calendarCells.map((cell) => {
            const visibleRecords = cell.records.slice(0, 3);
            const extraCount = cell.records.length - visibleRecords.length;
            const hasLiveWorking =
              cell.isToday && cell.records.some((r) => r.mode === 'working');

            return (
              <button
                key={cell.key}
                type="button"
                disabled={cell.other}
                onClick={() => !cell.other && setSelectedKey(cell.dateStr)}
                className={[
                  'df-day-cell',
                  'ad-cal-cell',
                  cell.other ? 'is-other' : '',
                  cell.records.length > 0 ? 'has-logs' : '',
                  hasLiveWorking ? 'has-live' : '',
                  cell.isToday ? 'is-today' : '',
                  !cell.other && selectedKey === cell.dateStr ? 'is-selected' : ''
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                <div className="df-day-top">
                  <span className="df-day-num">{cell.dayNum}</span>
                  {cell.isToday ? (
                    <span className="df-today-chip">TODAY</span>
                  ) : cell.records.length > 0 ? (
                    <span className="ad-day-count">{cell.records.length} emp</span>
                  ) : null}
                </div>

                {!cell.other && visibleRecords.length > 0 && (
                  <div className="ad-cell-emp-list">
                    {visibleRecords.map((rec) => {
                      const live = getLiveTimings(rec, todayKey, nowTs);
                      const isLiveWork = cell.isToday && rec.mode === 'working';
                      const isLiveBreak = cell.isToday && rec.mode === 'break';
                      return (
                        <span
                          key={rec._id || rec.userEmail}
                          className={`ad-emp-chip ${
                            isLiveWork ? 'is-working' : isLiveBreak ? 'is-break' : 'is-logged'
                          }`}
                          title={`${rec.employeeName}: Active ${fmtHMS(live.activeMs)}, Break ${fmtHMS(live.breakMs)}`}
                        >
                          <span className="ad-chip-name">{shortEmployeeName(rec.employeeName)}</span>
                          <span className="ad-chip-time">{fmtHMS(live.activeMs)}</span>
                        </span>
                      );
                    })}
                    {extraCount > 0 && (
                      <span className="ad-emp-more">+{extraCount} more</span>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Selected Day All-Employee Live Timing Table */}
        <div className="ad-day-inspector">
          <div className="ad-day-inspector-head">
            <div>
              <span className="ad-insp-kicker">Employee Live Work Timing</span>
              <h3 className="ad-insp-date">{fmtFullDate(selectedDateObj)}</h3>
            </div>
            <span className="df-cal-badge">
              {selectedDayRows.filter((r) => r.hasLogged).length} clocked in
            </span>
          </div>

          {selectedDayRows.length === 0 ? (
            <div className="ad-empty">
              No employee work timing logged for this date yet.
            </div>
          ) : (
            <div className="ad-table-wrap">
              <table className="data-table ad-timing-table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Department</th>
                    <th>Live Status</th>
                    <th>Active Work Time</th>
                    <th>Break Time</th>
                    <th>Total Elapsed</th>
                    <th>Last Sync</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedDayRows.map((row) => {
                    const totalMs = row.activeMs + row.breakMs;
                    return (
                      <tr key={row.key}>
                        <td>
                          <div className="ad-emp-cell-name">
                            {row.employeeName}
                            {row.employeeId ? ` (${row.employeeId})` : ''}
                            {adminCompanyEmail && row.companyEmail === adminCompanyEmail && (
                              <span
                                style={{
                                  marginLeft: '8px',
                                  fontSize: '10.5px',
                                  fontWeight: 700,
                                  padding: '2px 7px',
                                  borderRadius: '999px',
                                  background: '#ede9fe',
                                  color: '#5b21b6'
                                }}
                              >
                                Company Linked
                              </span>
                            )}
                          </div>
                          <div className="ad-emp-cell-email">
                            {row.userEmail}
                            {row.phone ? ` · ${row.phone}` : ''}
                          </div>
                        </td>
                        <td>{row.department}</td>
                        <td>
                          {row.mode === 'working' ? (
                            <span className="ad-status-badge working">
                              <span className="ad-live-dot" /> Working Live
                            </span>
                          ) : row.mode === 'break' ? (
                            <span className="ad-status-badge break">☕ On Break</span>
                          ) : row.hasLogged ? (
                            <span className="ad-status-badge logged">Logged</span>
                          ) : (
                            <span className="ad-status-badge offline">Not Clocked In</span>
                          )}
                        </td>
                        <td>
                          <strong className="ad-mono-time work">{fmt(row.activeMs)}</strong>
                        </td>
                        <td>
                          <span className="ad-mono-time brk">{fmt(row.breakMs)}</span>
                        </td>
                        <td>{row.hasLogged ? fmtHuman(totalMs) : '—'}</td>
                        <td className="ad-sync-cell">
                          {row.lastTs ? fmtWallClock(new Date(row.lastTs)) : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* 4. ADMIN ACTION PANELS */}
      <section className="ad-main-grid">
        {/* Leave Approval Queue */}
        <div className="ad-panel">
          <div className="ad-panel-head">
            <h2 className="ad-panel-title">
              {stats.pendingLeaves.length > 0 ? 'Pending Leave Approvals' : 'Recent Leave Requests'}
            </h2>
            <button type="button" className="ad-panel-link" onClick={() => goToTab('leave')}>
              View All →
            </button>
          </div>

          {loading ? (
            <div className="ad-empty">Loading leave requests...</div>
          ) : leaveListToShow.length === 0 ? (
            <div className="ad-empty">No leave requests submitted yet.</div>
          ) : (
            <div className="ad-leave-list">
              {leaveListToShow.map((leave) => (
                <div key={leave._id} className="ad-leave-item">
                  <div className="ad-leave-meta">
                    <div className="ad-leave-name">
                      {leave.userName || leave.userEmail || 'Employee'} · {leave.type}
                    </div>
                    <div className="ad-leave-sub">
                      {leave.from} to {leave.to} — {leave.reason}
                    </div>
                  </div>

                  <div className="ad-leave-actions">
                    {leave.status === 'Pending' ? (
                      <>
                        <button
                          type="button"
                          className="ad-act-btn approve"
                          disabled={updatingLeaveId === leave._id}
                          onClick={() => handleLeaveDecision(leave._id, 'Approved')}
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          className="ad-act-btn reject"
                          disabled={updatingLeaveId === leave._id}
                          onClick={() => handleLeaveDecision(leave._id, 'Rejected')}
                        >
                          Reject
                        </button>
                      </>
                    ) : (
                      <span className={`badge ${leave.status.toLowerCase()}`}>{leave.status}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Department Breakdown & Payroll Snapshot */}
        <div className="ad-stack">
          <div className="ad-panel">
            <div className="ad-panel-head">
              <h2 className="ad-panel-title">Department Breakdown</h2>
              <button type="button" className="ad-panel-link" onClick={() => goToTab('team')}>
                Team →
              </button>
            </div>

            {stats.departments.length === 0 ? (
              <div className="ad-empty">No team members found.</div>
            ) : (
              <div className="ad-dept-list">
                {stats.departments.map(([dept, count]) => {
                  const pct = team.length > 0 ? Math.round((count / team.length) * 100) : 0;
                  return (
                    <div key={dept} className="ad-dept-row">
                      <div className="ad-dept-top">
                        <span>{dept}</span>
                        <span>
                          {count} {count === 1 ? 'member' : 'members'} ({pct}%)
                        </span>
                      </div>
                      <div className="ad-dept-track">
                        <div className="ad-dept-fill" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="ad-panel">
            <div className="ad-panel-head">
              <h2 className="ad-panel-title">Recent Payroll Records</h2>
              <button type="button" className="ad-panel-link" onClick={() => goToTab('salary')}>
                Payroll →
              </button>
            </div>

            {salaries.length === 0 ? (
              <div className="ad-empty">No salary records available.</div>
            ) : (
              <div className="ad-mini-list">
                {salaries.slice(0, 4).map((rec) => (
                  <div key={rec.id} className="ad-mini-row">
                    <div>
                      <div className="ad-mini-title">{rec.name}</div>
                      <div className="ad-mini-sub">
                        {rec.department} · {rec.monthYear}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div className="ad-mini-title">{formatINR(rec.netSalary)}</div>
                      <span
                        className={`badge ${
                          rec.paymentStatus === 'Paid' ? 'approved' : 'pending'
                        }`}
                      >
                        {rec.paymentStatus}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
