import React, { useState, useEffect, useCallback } from 'react';
import { apiRequest } from '../client/src/services/api';
import { useAuth } from '../client/src/context/AuthContext';
import { useToast } from '../client/src/context/ToastContext';

function formatINR(val) {
  if (val === null || val === undefined || isNaN(val)) return '₹0';
  return '₹' + Math.round(val).toLocaleString('en-IN');
}

function numberToIndianWords(num) {
  num = Math.round(num || 0);
  if (num === 0) return 'Zero Rupees Only';

  const a = [
    '', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ', 'Ten ',
    'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ', 'Seventeen ', 'Eighteen ', 'Nineteen '
  ];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function inWords(n) {
    if (n < 20) return a[n];
    const digit = n % 10;
    return b[Math.floor(n / 10)] + (digit ? ' ' + a[digit] : ' ');
  }

  let str = '';
  const crore = Math.floor(num / 10000000);
  num %= 10000000;
  const lakh = Math.floor(num / 100000);
  num %= 100000;
  const thousand = Math.floor(num / 1000);
  num %= 1000;
  const hundred = Math.floor(num / 100);
  num %= 100;

  if (crore > 0) str += inWords(crore) + 'Crore ';
  if (lakh > 0) str += inWords(lakh) + 'Lakh ';
  if (thousand > 0) str += inWords(thousand) + 'Thousand ';
  if (hundred > 0) str += inWords(hundred) + 'Hundred ';
  if (num > 0) {
    if (str !== '') str += 'and ';
    str += inWords(num);
  }

  return str.trim() + ' Rupees Only';
}

function getSalInitials(name) {
  if (!name) return 'EM';
  const parts = name.trim().split(' ');
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const DEPT_COLORS = {
  Engineering: '#4f46e5',
  Design: '#9333ea',
  Product: '#0d9488',
  HR: '#059669',
  Marketing: '#ea580c',
  QA: '#3b82f6'
};

function SalaryAvatar({ record }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [record.avatar]);

  if (record.avatar && !failed) {
    return (
      <img
        src={record.avatar}
        className="sal-emp-avatar"
        alt={record.name}
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <div
      className="sal-emp-avatar-initials"
      style={{ background: record.avatarColor || '#452d73' }}
    >
      {getSalInitials(record.name)}
    </div>
  );
}

export default function SalaryManagementTab() {
  const { user, portalRole } = useAuth();
  const { showToast } = useToast();
  const adminCompanyEmail =
    portalRole === 'admin' ? (user?.companyEmail || user?.email || '').trim().toLowerCase() : '';

  const [records, setRecords] = useState([]);
  const [teamMembers, setTeamMembers] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [monthFilter, setMonthFilter] = useState('2026-11');
  const [deptFilter, setDeptFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Modals
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingRecordId, setEditingRecordId] = useState(null);
  const [payslipRecord, setPayslipRecord] = useState(null);
  const [deleteRecord, setDeleteRecord] = useState(null);

  const [salForm, setSalForm] = useState({
    empId: '',
    empEmail: '',
    name: '',
    avatar: '',
    department: '',
    role: '',
    monthYear: '2026-11',
    baseSalary: 60000,
    hra: 24000,
    specialAllowance: 10000,
    bonus: 0,
    pfDeduction: 2400,
    taxDeduction: 3000,
    professionalTax: 200,
    lopDeduction: 0,
    paymentStatus: 'Pending',
    paymentMethod: 'Bank Transfer (NEFT)',
    paymentDate: '',
    transactionId: ''
  });

  const fetchData = useCallback(async () => {
    try {
      const query = adminCompanyEmail
        ? `?companyEmail=${encodeURIComponent(adminCompanyEmail)}`
        : '';
      const [salData, teamData] = await Promise.all([
        apiRequest(`/salaries${query}`),
        apiRequest(`/team${query}`)
      ]);
      if (Array.isArray(salData)) {
        setRecords(salData);
        if (salData.length > 0) {
          const months = Array.from(new Set(salData.map((r) => r.monthYear))).sort().reverse();
          if (!months.includes('2026-11') && months.length > 0) {
            setMonthFilter(months[0]);
          }
        }
      }
      if (Array.isArray(teamData)) {
        setTeamMembers(teamData);
      }
    } catch (err) {
      showToast('Unable to load salary records from server', 'danger');
    }
  }, [showToast, adminCompanyEmail]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Filtered list
  const filtered = records.filter((item) => {
    if (monthFilter !== 'all' && item.monthYear !== monthFilter) return false;
    if (deptFilter !== 'all' && item.department.toLowerCase() !== deptFilter.toLowerCase()) return false;
    if (statusFilter !== 'all' && item.paymentStatus.toLowerCase() !== statusFilter.toLowerCase()) return false;
    if (searchQuery.trim() !== '') {
      const q = searchQuery.toLowerCase().trim();
      const mName = (item.name || '').toLowerCase().includes(q);
      const mId = (item.empId || '').toLowerCase().includes(q);
      const mRole = (item.role || '').toLowerCase().includes(q);
      if (!mName && !mId && !mRole) return false;
    }
    return true;
  });

  // KPI metrics
  let totalGross = 0;
  let totalNetDisbursed = 0;
  let pendingDues = 0;
  let totalDeductions = 0;
  filtered.forEach((r) => {
    totalGross += Number(r.grossSalary) || 0;
    totalDeductions += Number(r.totalDeductions) || 0;
    if (r.paymentStatus === 'Paid') totalNetDisbursed += Number(r.netSalary) || 0;
    else pendingDues += Number(r.netSalary) || 0;
  });
  const avgSalary = filtered.length ? Math.round(totalGross / filtered.length) : 0;

  // Dept distribution
  const deptTotals = {};
  let overallTotal = 0;
  filtered.forEach((r) => {
    const dept = r.department || 'Other';
    deptTotals[dept] = (deptTotals[dept] || 0) + (Number(r.grossSalary) || 0);
    overallTotal += Number(r.grossSalary) || 0;
  });

  const monthsList = Array.from(new Set(records.map((r) => r.monthYear))).sort().reverse();

  // Form calculations
  const formGross =
    Number(salForm.baseSalary || 0) +
    Number(salForm.hra || 0) +
    Number(salForm.specialAllowance || 0) +
    Number(salForm.bonus || 0);
  const formDeductions =
    Number(salForm.pfDeduction || 0) +
    Number(salForm.taxDeduction || 0) +
    Number(salForm.professionalTax || 0) +
    Number(salForm.lopDeduction || 0);
  const formNet = Math.max(0, formGross - formDeductions);

  const openAddSalaryModal = () => {
    setEditingRecordId(null);
    const currentMonthStr = new Date().toISOString().slice(0, 7);
    setSalForm({
      empId: '',
      empEmail: '',
      name: '',
      avatar: '',
      department: '',
      role: '',
      monthYear: monthFilter !== 'all' ? monthFilter : currentMonthStr,
      baseSalary: 60000,
      hra: 24000,
      specialAllowance: 10000,
      bonus: 0,
      pfDeduction: 2400,
      taxDeduction: 3000,
      professionalTax: 200,
      lopDeduction: 0,
      paymentStatus: 'Pending',
      paymentMethod: 'Bank Transfer (NEFT)',
      paymentDate: new Date().toISOString().slice(0, 10),
      transactionId: ''
    });
    setFormModalOpen(true);
  };

  const openEditSalaryModal = (record) => {
    setEditingRecordId(record.id);
    setSalForm({
      empId: record.empId || '',
      empEmail: record.empEmail || '',
      name: record.name || '',
      avatar: record.avatar || '',
      department: record.department || '',
      role: record.role || '',
      monthYear: record.monthYear || '2026-11',
      baseSalary: record.baseSalary || 0,
      hra: record.hra || 0,
      specialAllowance: record.specialAllowance || 0,
      bonus: record.bonus || 0,
      pfDeduction: record.pfDeduction || 0,
      taxDeduction: record.taxDeduction || 0,
      professionalTax: record.professionalTax || 0,
      lopDeduction: record.lopDeduction || 0,
      paymentStatus: record.paymentStatus || 'Pending',
      paymentMethod: record.paymentMethod || 'Bank Transfer (NEFT)',
      paymentDate: record.paymentDate || '',
      transactionId: record.transactionId || ''
    });
    setFormModalOpen(true);
  };

  const handleEmpSelectChange = (e) => {
    const empId = e.target.value;
    const member = teamMembers.find((m) => m.id === empId);
    setSalForm((p) => ({
      ...p,
      empId,
      empEmail: member ? (member.email || '').trim().toLowerCase() : p.empEmail,
      name: member ? member.name : p.name,
      avatar: member ? member.avatar : p.avatar,
      department: member ? member.department : p.department,
      role: member ? member.role : p.role
    }));
  };

  const handleSalarySubmit = async (e) => {
    e.preventDefault();
    if (!salForm.empId || !salForm.department || !salForm.monthYear) {
      showToast('Please select employee, department and month cycle.', 'info');
      return;
    }

    let txn = salForm.transactionId.trim();
    if (salForm.paymentStatus === 'Paid' && !txn) {
      txn = 'TXN-' + Math.floor(1000000 + Math.random() * 9000000);
    }

    const payload = {
      empId: salForm.empId,
      empEmail: (salForm.empEmail || '').trim().toLowerCase(),
      name: salForm.name,
      department: salForm.department.trim(),
      role: salForm.role.trim(),
      avatar: salForm.avatar,
      monthYear: salForm.monthYear.trim(),
      baseSalary: Number(salForm.baseSalary) || 0,
      hra: Number(salForm.hra) || 0,
      specialAllowance: Number(salForm.specialAllowance) || 0,
      bonus: Number(salForm.bonus) || 0,
      pfDeduction: Number(salForm.pfDeduction) || 0,
      taxDeduction: Number(salForm.taxDeduction) || 0,
      professionalTax: Number(salForm.professionalTax) || 0,
      lopDeduction: Number(salForm.lopDeduction) || 0,
      grossSalary: formGross,
      totalDeductions: formDeductions,
      netSalary: formNet,
      paymentStatus: salForm.paymentStatus,
      paymentMethod: salForm.paymentMethod,
      paymentDate: salForm.paymentDate,
      transactionId: txn,
      ...(adminCompanyEmail ? { companyEmail: adminCompanyEmail } : {})
    };

    try {
      if (editingRecordId) {
        const updated = await apiRequest(`/salaries/${editingRecordId}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
        setRecords((prev) => prev.map((r) => (r.id === editingRecordId ? updated : r)));
        showToast(`Compensation updated for ${updated.name}`, 'success');
      } else {
        const created = await apiRequest('/salaries', {
          method: 'POST',
          body: JSON.stringify({
            ...payload,
            avatarColor: '#452d73',
            unpaidLeaveDays: 0,
            bankName: 'HDFC Bank Ltd.',
            accountNumber: '••••••••' + Math.floor(1000 + Math.random() * 9000),
            pan: 'PAN' + Math.floor(10000 + Math.random() * 90000),
            pfNumber: 'PF/MH/44921/' + Math.floor(100 + Math.random() * 900)
          })
        });
        setRecords((prev) => [created, ...prev]);
        showToast(`Salary record created for ${created.name}`, 'success');
      }
      setFormModalOpen(false);
    } catch (err) {
      showToast(err.message || 'Error saving salary record', 'danger');
    }
  };

  const quickToggleStatus = async (record) => {
    try {
      const updated = await apiRequest(`/salaries/${record.id}/toggle-status`, {
        method: 'PATCH'
      });
      setRecords((prev) => prev.map((r) => (r.id === record.id ? updated : r)));
      if (updated.paymentStatus === 'Paid') {
        showToast(`Disbursed salary of ${formatINR(updated.netSalary)} to ${updated.name}`, 'success');
      } else {
        showToast(`Marked ${updated.name}'s salary as Pending`, 'info');
      }
    } catch (err) {
      showToast(err.message || 'Could not update status', 'danger');
    }
  };

  const runPayrollBatch = async () => {
    try {
      const res = await apiRequest('/salaries/disburse-batch', {
        method: 'POST',
        body: JSON.stringify({ monthYear: monthFilter })
      });
      if (res.count === 0) {
        showToast('No pending salary records to disburse in selected cycle.', 'info');
        return;
      }
      setRecords(res.records || []);
      showToast(
        `Successfully disbursed payroll for ${res.count} employees (${formatINR(res.totalAmount)})!`,
        'success'
      );
    } catch (err) {
      showToast(err.message || 'Error disbursing payroll', 'danger');
    }
  };

  const executeDeleteSalary = async () => {
    if (!deleteRecord) return;
    try {
      await apiRequest(`/salaries/${deleteRecord.id}`, { method: 'DELETE' });
      setRecords((prev) => prev.filter((r) => r.id !== deleteRecord.id));
      showToast('Salary record deleted successfully', 'info');
    } catch (err) {
      showToast(err.message || 'Error deleting record', 'danger');
    }
    setDeleteRecord(null);
  };

  const exportSalaryCSV = () => {
    if (filtered.length === 0) {
      showToast('No salary records available to export.', 'info');
      return;
    }

    const headers = [
      'Salary Slip ID', 'Employee ID', 'Employee Name', 'Department', 'Designation', 'Cycle',
      'Base Salary', 'HRA', 'Special Allowance', 'Bonus', 'Gross Salary',
      'PF Deduction', 'TDS Tax', 'Professional Tax', 'LOP Deduction', 'Total Deductions',
      'Net Salary', 'Payment Status', 'Payment Date', 'Payment Method', 'Transaction ID'
    ];

    const rows = filtered.map((r) => [
      `"${r.id}"`,
      `"${r.empId}"`,
      `"${(r.name || '').replace(/"/g, '""')}"`,
      `"${r.department}"`,
      `"${(r.role || '').replace(/"/g, '""')}"`,
      `"${r.monthYear}"`,
      r.baseSalary,
      r.hra,
      r.specialAllowance,
      r.bonus,
      r.grossSalary,
      r.pfDeduction,
      r.taxDeduction,
      r.professionalTax,
      r.lopDeduction,
      r.totalDeductions,
      r.netSalary,
      `"${r.paymentStatus}"`,
      `"${r.paymentDate || ''}"`,
      `"${r.paymentMethod || ''}"`,
      `"${r.transactionId || ''}"`
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute(
      'download',
      `Payroll_Report_${monthFilter}_${new Date().toISOString().split('T')[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Payroll report exported to CSV successfully!', 'success');
  };

  const formatMonthLabel = (m) => {
    const parts = (m || '2026-11').split('-');
    const d = new Date(parts[0], parseInt(parts[1], 10) - 1, 1);
    return d.toLocaleString('default', { month: 'long', year: 'numeric' });
  };

  return (
    <div className="tab-content">
      <div
        className="page-header"
        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px' }}
      >
        <div>
          <div>Salary &amp; Payroll Management</div>
          <div style={{ fontSize: '14px', fontWeight: 'normal', color: '#e9e1ff', marginTop: '4px' }}>
            Employee compensation structures, tax &amp; PF deductions, batch payroll disbursements, and corporate payslips
          </div>
        </div>
      </div>

      <div className="white-card">
        <div className="salary-container">
          <div className="sal-header-row">
            <div className="sal-header-left">
              <h3>Compensation &amp; Payroll Hub</h3>
              <p>Manage monthly cycles, track disbursements, and issue professional corporate payslips</p>
            </div>
            <div className="sal-header-actions">
              <button type="button" className="sal-btn sal-btn-success" onClick={runPayrollBatch}>
                ⚡ Run / Disburse Payroll
              </button>
              <button type="button" className="sal-btn sal-btn-primary" onClick={openAddSalaryModal}>
                + Define Salary Structure
              </button>
              <button type="button" className="sal-btn sal-btn-outline" onClick={exportSalaryCSV}>
                📥 Export CSV
              </button>
            </div>
          </div>

          {/* KPI STATS */}
          <div className="sal-stats-grid">
            <div className="sal-stat-card">
              <div className="sal-stat-icon purple">💰</div>
              <div className="sal-stat-info">
                <div className="sal-stat-val">{formatINR(totalGross)}</div>
                <div className="sal-stat-lbl">Total Gross Payroll</div>
              </div>
            </div>
            <div className="sal-stat-card">
              <div className="sal-stat-icon green">✅</div>
              <div className="sal-stat-info">
                <div className="sal-stat-val">{formatINR(totalNetDisbursed)}</div>
                <div className="sal-stat-lbl">Total Net Disbursed</div>
              </div>
            </div>
            <div className="sal-stat-card">
              <div className="sal-stat-icon amber">⏳</div>
              <div className="sal-stat-info">
                <div className="sal-stat-val">{formatINR(pendingDues)}</div>
                <div className="sal-stat-lbl">Pending Dues</div>
              </div>
            </div>
            <div className="sal-stat-card">
              <div className="sal-stat-icon rose">⚖️</div>
              <div className="sal-stat-info">
                <div className="sal-stat-val">{formatINR(totalDeductions)}</div>
                <div className="sal-stat-lbl">Taxes &amp; Deductions</div>
              </div>
            </div>
            <div className="sal-stat-card">
              <div className="sal-stat-icon blue">📊</div>
              <div className="sal-stat-info">
                <div className="sal-stat-val">{formatINR(avgSalary)}</div>
                <div className="sal-stat-lbl">Average Net Pay</div>
              </div>
            </div>
          </div>

          {/* DEPT PAYROLL ALLOCATION */}
          <div className="sal-dept-budget-card">
            <div className="sal-dept-budget-header">
              <h4>🏢 Departmental Payroll Allocation</h4>
              <span style={{ fontSize: '12px', color: '#64748b', fontWeight: 500 }}>
                Based on filtered payroll cycle
              </span>
            </div>
            <div className="sal-dept-budget-bars">
              {Object.keys(deptTotals).length === 0 ? (
                <div style={{ color: '#64748b', fontSize: '13px' }}>
                  No payroll data available for department distribution.
                </div>
              ) : (
                Object.keys(deptTotals).map((dept) => {
                  const amount = deptTotals[dept];
                  const pct = overallTotal > 0 ? Math.round((amount / overallTotal) * 100) : 0;
                  const color = DEPT_COLORS[dept] || '#64748b';
                  return (
                    <div key={dept} className="sal-dept-bar-row">
                      <div className="sal-dept-bar-label">{dept}</div>
                      <div className="sal-dept-bar-track">
                        <div
                          className="sal-dept-bar-fill"
                          style={{ width: `${pct}%`, background: color }}
                        ></div>
                      </div>
                      <div className="sal-dept-bar-val">
                        {formatINR(amount)}{' '}
                        <span style={{ fontWeight: 'normal', color: '#94a3b8', fontSize: '11px' }}>
                          ({pct}%)
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* TOOLBAR */}
          <div className="sal-toolbar">
            <div className="sal-toolbar-left">
              <div className="sal-search-wrap">
                <span className="sal-search-icon">🔍</span>
                <input
                  type="text"
                  placeholder="Search employee, ID or role..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <select
                className="sal-select"
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
              >
                <option value="all">All Cycles</option>
                {monthsList.map((m) => (
                  <option key={m} value={m}>
                    {formatMonthLabel(m)}
                  </option>
                ))}
              </select>

              <select
                className="sal-select"
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
              >
                <option value="all">All Departments</option>
                <option value="Engineering">Engineering</option>
                <option value="Design">Design</option>
                <option value="Product">Product</option>
                <option value="HR">HR</option>
                <option value="Marketing">Marketing</option>
                <option value="QA">QA</option>
              </select>

              <select
                className="sal-select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">All Statuses</option>
                <option value="Paid">Paid</option>
                <option value="Pending">Pending</option>
                <option value="Processing">Processing</option>
                <option value="On Hold">On Hold</option>
              </select>
            </div>

            <div className="sal-toolbar-right">
              <span style={{ fontSize: '13px', fontWeight: 600, color: '#64748b' }}>
                {filtered.length} Employee{filtered.length === 1 ? '' : 's'}
              </span>
            </div>
          </div>

          {/* TABLE */}
          <div className="sal-table-wrap">
            <table className="sal-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Department</th>
                  <th>Gross Earnings</th>
                  <th>Deductions</th>
                  <th>Net In-Hand</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan="7">
                      <div className="sal-empty-state">
                        <div className="sal-empty-icon">💳</div>
                        <div className="sal-empty-title">No Salary Records Found</div>
                        <p>Try adjusting your search criteria, department, or month cycle filter.</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filtered.map((r) => {
                    const statusClass = (r.paymentStatus || 'pending')
                      .toLowerCase()
                      .replace(/\s+/g, '');
                    return (
                      <tr key={r.id}>
                        <td>
                          <div className="sal-emp-cell">
                            <SalaryAvatar record={r} />
                            <div>
                              <div className="sal-emp-name">{r.name}</div>
                              <div className="sal-emp-meta">
                                <span>{r.empId}</span> • <span>{r.role}</span>
                              </div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="sal-dept-tag">{r.department}</span>
                        </td>
                        <td>
                          <div className="sal-money-bold">{formatINR(r.grossSalary)}</div>
                          <span className="sal-money-sub">Base: {formatINR(r.baseSalary)}</span>
                        </td>
                        <td>
                          <div className="sal-deduction-text">-{formatINR(r.totalDeductions)}</div>
                          <span className="sal-money-sub">
                            PF: {formatINR(r.pfDeduction)} | Tax: {formatINR(r.taxDeduction)}
                          </span>
                        </td>
                        <td>
                          <div className="sal-money-net">{formatINR(r.netSalary)}</div>
                          <span className="sal-money-sub">{r.paymentMethod || 'Bank Transfer'}</span>
                        </td>
                        <td>
                          <span
                            className={`sal-badge ${
                              statusClass === 'onhold' ? 'hold' : statusClass
                            }`}
                          >
                            {r.paymentStatus}
                          </span>
                          {r.paymentDate && (
                            <span className="sal-money-sub" style={{ marginTop: '4px' }}>
                              {r.paymentDate}
                            </span>
                          )}
                        </td>
                        <td>
                          <div className="sal-actions-cell">
                            <button
                              type="button"
                              className="sal-act-btn print"
                              title="View & Print Payslip"
                              onClick={() => setPayslipRecord(r)}
                            >
                              📄 Slip
                            </button>
                            <button
                              type="button"
                              className="sal-act-btn edit"
                              title="Edit Compensation"
                              onClick={() => openEditSalaryModal(r)}
                            >
                              ✏️
                            </button>
                            <button
                              type="button"
                              className="sal-act-btn"
                              title="Toggle Paid/Pending Status"
                              onClick={() => quickToggleStatus(r)}
                            >
                              {r.paymentStatus === 'Paid' ? '↩️' : '💳'}
                            </button>
                            <button
                              type="button"
                              className="sal-act-btn delete"
                              title="Delete Record"
                              onClick={() => setDeleteRecord(r)}
                            >
                              🗑️
                            </button>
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
      </div>

      {/* Add / Edit Salary Record Modal */}
      {formModalOpen && (
        <div
          className="modal-overlay active"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setFormModalOpen(false);
          }}
        >
          <div className="modal-card" style={{ maxWidth: '680px' }}>
            <div className="modal-header">
              <h3>
                {editingRecordId
                  ? `Edit Compensation: ${salForm.name}`
                  : 'Define Employee Salary Structure'}
              </h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setFormModalOpen(false)}
              >
                &times;
              </button>
            </div>
            <form onSubmit={handleSalarySubmit}>
              <div className="modal-body">
                <div className="sal-modal-form-grid">
                  <div className="sal-form-section-title">👤 Employee &amp; Payroll Cycle</div>

                  <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label>Select Employee *</label>
                    <select value={salForm.empId} onChange={handleEmpSelectChange} required>
                      <option value="">-- Choose Employee --</option>
                      {teamMembers.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.id} - {m.department})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label>Department *</label>
                    <input
                      type="text"
                      value={salForm.department}
                      onChange={(e) => setSalForm((p) => ({ ...p, department: e.target.value }))}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>Designation / Role *</label>
                    <input
                      type="text"
                      value={salForm.role}
                      onChange={(e) => setSalForm((p) => ({ ...p, role: e.target.value }))}
                      required
                    />
                  </div>

                  <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label>Payroll Cycle Month (YYYY-MM) *</label>
                    <input
                      type="month"
                      value={salForm.monthYear}
                      onChange={(e) => setSalForm((p) => ({ ...p, monthYear: e.target.value }))}
                      required
                    />
                  </div>

                  <div className="sal-form-section-title">💵 1. Monthly Earnings Breakdown (₹)</div>

                  <div className="form-group">
                    <label>Basic Salary (₹) *</label>
                    <input
                      type="number"
                      min="0"
                      step="500"
                      value={salForm.baseSalary}
                      onChange={(e) => setSalForm((p) => ({ ...p, baseSalary: e.target.value }))}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>House Rent Allowance (HRA) (₹)</label>
                    <input
                      type="number"
                      min="0"
                      step="500"
                      value={salForm.hra}
                      onChange={(e) => setSalForm((p) => ({ ...p, hra: e.target.value }))}
                    />
                  </div>

                  <div className="form-group">
                    <label>Special &amp; Conveyance Allowance (₹)</label>
                    <input
                      type="number"
                      min="0"
                      step="500"
                      value={salForm.specialAllowance}
                      onChange={(e) =>
                        setSalForm((p) => ({ ...p, specialAllowance: e.target.value }))
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label>Performance Bonus / Incentive (₹)</label>
                    <input
                      type="number"
                      min="0"
                      step="500"
                      value={salForm.bonus}
                      onChange={(e) => setSalForm((p) => ({ ...p, bonus: e.target.value }))}
                    />
                  </div>

                  <div className="sal-form-section-title">
                    ⚖️ 2. Monthly Deductions &amp; Withholdings (₹)
                  </div>

                  <div className="form-group">
                    <label>Provident Fund (PF) (₹)</label>
                    <input
                      type="number"
                      min="0"
                      step="100"
                      value={salForm.pfDeduction}
                      onChange={(e) => setSalForm((p) => ({ ...p, pfDeduction: e.target.value }))}
                    />
                  </div>

                  <div className="form-group">
                    <label>TDS / Income Tax (₹)</label>
                    <input
                      type="number"
                      min="0"
                      step="100"
                      value={salForm.taxDeduction}
                      onChange={(e) => setSalForm((p) => ({ ...p, taxDeduction: e.target.value }))}
                    />
                  </div>

                  <div className="form-group">
                    <label>Professional Tax (PT) (₹)</label>
                    <input
                      type="number"
                      min="0"
                      step="50"
                      value={salForm.professionalTax}
                      onChange={(e) =>
                        setSalForm((p) => ({ ...p, professionalTax: e.target.value }))
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label>Loss of Pay / Unpaid Leave (₹)</label>
                    <input
                      type="number"
                      min="0"
                      step="100"
                      value={salForm.lopDeduction}
                      onChange={(e) => setSalForm((p) => ({ ...p, lopDeduction: e.target.value }))}
                    />
                  </div>

                  <div className="sal-calc-card">
                    <div className="sal-calc-item">
                      <span className="lbl">Gross Earnings</span>
                      <span className="val">{formatINR(formGross)}</span>
                    </div>
                    <div className="sal-calc-item">
                      <span className="lbl">Total Deductions</span>
                      <span className="val" style={{ color: '#ef4444' }}>
                        {formatINR(formDeductions)}
                      </span>
                    </div>
                    <div className="sal-calc-item highlight">
                      <span className="lbl">Net Take-Home Pay</span>
                      <span className="val">{formatINR(formNet)}</span>
                    </div>
                  </div>

                  <div className="sal-form-section-title">💳 3. Disbursement &amp; Status Details</div>

                  <div className="form-group">
                    <label>Disbursement Status</label>
                    <select
                      value={salForm.paymentStatus}
                      onChange={(e) => setSalForm((p) => ({ ...p, paymentStatus: e.target.value }))}
                    >
                      <option value="Paid">Paid</option>
                      <option value="Pending">Pending</option>
                      <option value="Processing">Processing</option>
                      <option value="On Hold">On Hold</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label>Payment Method</label>
                    <select
                      value={salForm.paymentMethod}
                      onChange={(e) => setSalForm((p) => ({ ...p, paymentMethod: e.target.value }))}
                    >
                      <option value="Bank Transfer (NEFT)">Bank Transfer (NEFT)</option>
                      <option value="Direct Deposit">Direct Deposit</option>
                      <option value="Bank Transfer (IMPS)">Bank Transfer (IMPS)</option>
                      <option value="UPI">UPI</option>
                      <option value="Cheque">Cheque</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label>Payment Date</label>
                    <input
                      type="date"
                      value={salForm.paymentDate}
                      onChange={(e) => setSalForm((p) => ({ ...p, paymentDate: e.target.value }))}
                    />
                  </div>

                  <div className="form-group">
                    <label>Transaction / UTR Reference</label>
                    <input
                      type="text"
                      placeholder="Auto-generated if paid"
                      value={salForm.transactionId}
                      onChange={(e) => setSalForm((p) => ({ ...p, transactionId: e.target.value }))}
                    />
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setFormModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="sal-btn sal-btn-primary">
                  Save Salary Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Corporate Payslip Modal */}
      {payslipRecord && (
        <div
          id="salaryPayslipModal"
          className="modal-overlay active"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setPayslipRecord(null);
          }}
        >
          <div className="modal-card payslip-modal-card">
            <div className="modal-header">
              <h3>Official Corporate Payslip</h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setPayslipRecord(null)}
              >
                &times;
              </button>
            </div>
            <div className="modal-body" style={{ background: '#f8fafc', padding: '24px' }}>
              <div className="payslip-sheet">
                <div className="payslip-header">
                  <div className="payslip-brand">
                    <img src="/img/TSlogo.png" alt="Company Logo" className="payslip-logo" />
                    <div className="payslip-company-info">
                      <h2>TechSolutions Enterprise Pvt. Ltd.</h2>
                      <p>
                        Registered Office: Prestige Tech Park, Marathahalli-Sarjapur Ring Rd,
                        Bengaluru - 560103
                      </p>
                      <p>
                        Corporate Identity Number (CIN): U72200KA2022PTC158941 | GSTIN:
                        29AABCT1332Q1ZV
                      </p>
                    </div>
                  </div>
                  <div className="payslip-title-block">
                    <span className="payslip-badge">Salary Slip</span>
                    <div className="payslip-period">
                      Payslip for {formatMonthLabel(payslipRecord.monthYear)}
                    </div>
                  </div>
                </div>

                <div className="payslip-meta-grid">
                  <div>
                    <div className="payslip-meta-row">
                      <span className="payslip-meta-label">Employee Name:</span>
                      <span className="payslip-meta-value">{payslipRecord.name}</span>
                    </div>
                    <div className="payslip-meta-row">
                      <span className="payslip-meta-label">Employee Code:</span>
                      <span className="payslip-meta-value">{payslipRecord.empId}</span>
                    </div>
                    <div className="payslip-meta-row">
                      <span className="payslip-meta-label">Department:</span>
                      <span className="payslip-meta-value">{payslipRecord.department}</span>
                    </div>
                    <div className="payslip-meta-row">
                      <span className="payslip-meta-label">Designation:</span>
                      <span className="payslip-meta-value">{payslipRecord.role}</span>
                    </div>
                  </div>
                  <div>
                    <div className="payslip-meta-row">
                      <span className="payslip-meta-label">Bank Name:</span>
                      <span className="payslip-meta-value">
                        {payslipRecord.bankName || 'HDFC Bank Ltd.'}
                      </span>
                    </div>
                    <div className="payslip-meta-row">
                      <span className="payslip-meta-label">Account No:</span>
                      <span className="payslip-meta-value">
                        {payslipRecord.accountNumber || '••••••••4892'}
                      </span>
                    </div>
                    <div className="payslip-meta-row">
                      <span className="payslip-meta-label">Income Tax PAN:</span>
                      <span className="payslip-meta-value">{payslipRecord.pan || 'ABCDE1234F'}</span>
                    </div>
                    <div className="payslip-meta-row">
                      <span className="payslip-meta-label">UAN / PF Number:</span>
                      <span className="payslip-meta-value">
                        {payslipRecord.pfNumber || 'PF/MH/44921/001'}
                      </span>
                    </div>
                    <div className="payslip-meta-row">
                      <span className="payslip-meta-label">Payment Method:</span>
                      <span className="payslip-meta-value">
                        {payslipRecord.paymentMethod || 'Bank Transfer (NEFT)'}
                      </span>
                    </div>
                    <div className="payslip-meta-row">
                      <span className="payslip-meta-label">Transaction Ref:</span>
                      <span className="payslip-meta-value">
                        {payslipRecord.transactionId || 'N/A (Pending)'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="payslip-tables-row">
                  <table className="payslip-breakdown-table">
                    <thead>
                      <tr>
                        <th>Earnings</th>
                        <th style={{ textAlign: 'right' }}>Amount (₹)</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>Basic Salary</td>
                        <td style={{ textAlign: 'right' }}>{formatINR(payslipRecord.baseSalary)}</td>
                      </tr>
                      <tr>
                        <td>House Rent Allowance (HRA)</td>
                        <td style={{ textAlign: 'right' }}>{formatINR(payslipRecord.hra)}</td>
                      </tr>
                      <tr>
                        <td>Special &amp; Conveyance Allowance</td>
                        <td style={{ textAlign: 'right' }}>
                          {formatINR(payslipRecord.specialAllowance)}
                        </td>
                      </tr>
                      <tr>
                        <td>Performance Bonus &amp; Incentives</td>
                        <td style={{ textAlign: 'right' }}>{formatINR(payslipRecord.bonus)}</td>
                      </tr>
                      <tr className="total-row">
                        <td>Total Gross Earnings</td>
                        <td style={{ textAlign: 'right' }}>{formatINR(payslipRecord.grossSalary)}</td>
                      </tr>
                    </tbody>
                  </table>

                  <table className="payslip-breakdown-table">
                    <thead>
                      <tr>
                        <th>Deductions</th>
                        <th style={{ textAlign: 'right' }}>Amount (₹)</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>Provident Fund (Employee PF)</td>
                        <td style={{ textAlign: 'right' }}>{formatINR(payslipRecord.pfDeduction)}</td>
                      </tr>
                      <tr>
                        <td>Tax Deducted at Source (TDS)</td>
                        <td style={{ textAlign: 'right' }}>{formatINR(payslipRecord.taxDeduction)}</td>
                      </tr>
                      <tr>
                        <td>Professional Tax (PT)</td>
                        <td style={{ textAlign: 'right' }}>
                          {formatINR(payslipRecord.professionalTax)}
                        </td>
                      </tr>
                      <tr>
                        <td>Loss of Pay (LOP Days)</td>
                        <td style={{ textAlign: 'right' }}>{formatINR(payslipRecord.lopDeduction)}</td>
                      </tr>
                      <tr className="total-row">
                        <td>Total Deductions</td>
                        <td style={{ textAlign: 'right', color: '#ef4444' }}>
                          {formatINR(payslipRecord.totalDeductions)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="payslip-net-box">
                  <div>
                    <div className="label">Net Payable In-Hand Amount</div>
                    <div className="words">{numberToIndianWords(payslipRecord.netSalary)}</div>
                  </div>
                  <div className="amount">{formatINR(payslipRecord.netSalary)}</div>
                </div>

                <div className="payslip-footer-row">
                  <div className="payslip-disclaimer">
                    <p>
                      <strong>Note:</strong> This is a secure computer-generated electronic pay slip
                      and requires no physical seal or signature. For any payroll reconciliation or
                      tax calculation inquiries, please contact finance-helpdesk@techsolutions.com.
                    </p>
                  </div>
                  <div className="payslip-signatory">
                    <div className="payslip-signature-line"></div>
                    <div className="payslip-signatory-name">Authorized Signatory</div>
                    <div className="payslip-signatory-title">VP of Finance &amp; People Operations</div>
                  </div>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setPayslipRecord(null)}
              >
                Close
              </button>
              <button
                type="button"
                className="sal-btn sal-btn-primary"
                onClick={() => window.print()}
              >
                🖨️ Print Payslip
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Salary Modal */}
      {deleteRecord && (
        <div
          className="modal-overlay active"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDeleteRecord(null);
          }}
        >
          <div className="modal-card" style={{ maxWidth: '440px' }}>
            <div className="modal-header">
              <h3 style={{ color: '#ef4444' }}>Delete Salary Record</h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setDeleteRecord(null)}
              >
                &times;
              </button>
            </div>
            <div className="modal-body" style={{ paddingTop: '16px' }}>
              <p style={{ fontSize: '15px', color: '#334155', lineHeight: 1.5 }}>
                Are you sure you want to delete the payroll record for{' '}
                <strong>
                  {deleteRecord.name} ({deleteRecord.monthYear})
                </strong>
                ? This action cannot be reversed.
              </p>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDeleteRecord(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn"
                style={{ background: '#ef4444', color: '#fff' }}
                onClick={executeDeleteSalary}
              >
                Yes, Delete Record
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
