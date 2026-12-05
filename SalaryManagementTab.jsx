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

export default function SalaryManagementTab() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [records, setRecords] = useState([]);
  const [monthFilter, setMonthFilter] = useState('all');
  const [payslipRecord, setPayslipRecord] = useState(null);

  const fetchData = useCallback(async () => {
    try {
      const empEmail = (user?.email || '').trim().toLowerCase();
      const empId = (user?.employeeId || '').trim();
      const fullName = (user?.fullName || '').trim();

      const params = new URLSearchParams();
      if (user?.companyEmail) params.set('companyEmail', user.companyEmail.trim().toLowerCase());
      if (empEmail) params.set('empEmail', empEmail);
      if (empId) params.set('empId', empId);
      if (fullName) params.set('empName', fullName);

      const query = params.toString() ? `?${params.toString()}` : '';
      const salData = await apiRequest(`/salaries${query}`);
      if (Array.isArray(salData)) {
        const empIdLower = empId.toLowerCase();
        const fullNameLower = fullName.toLowerCase();
        const mine = salData.filter(
          (r) =>
            (empEmail && (r.empEmail || '').trim().toLowerCase() === empEmail) ||
            (empIdLower && (r.empId || '').trim().toLowerCase() === empIdLower) ||
            (fullNameLower && (r.name || '').trim().toLowerCase() === fullNameLower)
        );
        setRecords(mine);
      } else {
        setRecords([]);
      }
    } catch (err) {
      showToast('Unable to load salary records from server', 'danger');
    }
  }, [user?.companyEmail, user?.email, user?.employeeId, user?.fullName, showToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const monthsList = Array.from(new Set(records.map((r) => r.monthYear))).sort().reverse();
  const filtered = records.filter((r) => monthFilter === 'all' || r.monthYear === monthFilter);

  const totalEarned = filtered
    .filter((r) => r.paymentStatus === 'Paid')
    .reduce((sum, r) => sum + (Number(r.netSalary) || 0), 0);
  const pendingAmount = filtered
    .filter((r) => r.paymentStatus !== 'Paid')
    .reduce((sum, r) => sum + (Number(r.netSalary) || 0), 0);
  const latestRecord = filtered[0] || null;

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
          <div>My Salary &amp; Payslips</div>
          <div style={{ fontSize: '14px', fontWeight: 'normal', color: '#e9e1ff', marginTop: '4px' }}>
            View your monthly compensation breakdown, payment status, and downloadable payslips
          </div>
        </div>
      </div>

      <div className="white-card">
        <div className="salary-container">
          <div className="sal-stats-grid">
            <div className="sal-stat-card">
              <div className="sal-stat-icon green">✅</div>
              <div className="sal-stat-info">
                <div className="sal-stat-val">{formatINR(totalEarned)}</div>
                <div className="sal-stat-lbl">Total Paid</div>
              </div>
            </div>
            <div className="sal-stat-card">
              <div className="sal-stat-icon amber">⏳</div>
              <div className="sal-stat-info">
                <div className="sal-stat-val">{formatINR(pendingAmount)}</div>
                <div className="sal-stat-lbl">Pending Disbursement</div>
              </div>
            </div>
            <div className="sal-stat-card">
              <div className="sal-stat-icon purple">💳</div>
              <div className="sal-stat-info">
                <div className="sal-stat-val">
                  {latestRecord ? formatINR(latestRecord.netSalary) : '₹0'}
                </div>
                <div className="sal-stat-lbl">Latest Net Pay</div>
              </div>
            </div>
            <div className="sal-stat-card">
              <div className="sal-stat-icon blue">📄</div>
              <div className="sal-stat-info">
                <div className="sal-stat-val">{filtered.length}</div>
                <div className="sal-stat-lbl">Available Payslips</div>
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
              margin: '18px 0 12px'
            }}
          >
            <h3 style={{ margin: 0, color: '#452d73' }}>Salary History</h3>
            <select
              className="filter-select"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
            >
              <option value="all">All Months</option>
              {monthsList.map((m) => (
                <option key={m} value={m}>
                  {formatMonthLabel(m)}
                </option>
              ))}
            </select>
          </div>

          <div className="sal-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Cycle</th>
                  <th>Employee</th>
                  <th>Gross Pay</th>
                  <th>Deductions</th>
                  <th>Net Pay</th>
                  <th>Status</th>
                  <th>Payslip</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan="7" style={{ textAlign: 'center', color: '#64748b' }}>
                      No salary records available yet.
                    </td>
                  </tr>
                ) : (
                  filtered.map((rec) => (
                    <tr key={rec.id}>
                      <td>
                        <strong>{formatMonthLabel(rec.monthYear)}</strong>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{rec.name}</div>
                        <div style={{ fontSize: '12px', color: '#64748b' }}>
                          {rec.empId} · {rec.department}
                        </div>
                      </td>
                      <td>{formatINR(rec.grossSalary)}</td>
                      <td style={{ color: '#ef4444' }}>-{formatINR(rec.totalDeductions)}</td>
                      <td>
                        <strong>{formatINR(rec.netSalary)}</strong>
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            rec.paymentStatus === 'Paid' ? 'approved' : 'pending'
                          }`}
                        >
                          {rec.paymentStatus}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="sal-btn sal-btn-outline"
                          style={{ padding: '5px 10px', fontSize: '12.5px' }}
                          onClick={() => setPayslipRecord(rec)}
                        >
                          📄 View Payslip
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
                      <h2>{user?.companyName || 'Track-Staff Enterprise Pvt. Ltd.'}</h2>
                      <p>Official Employee Salary Statement</p>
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
                        <td>Performance Bonus</td>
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
                        <td>Provident Fund (PF)</td>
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
                        <td>Loss of Pay (LOP)</td>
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
    </div>
  );
}
