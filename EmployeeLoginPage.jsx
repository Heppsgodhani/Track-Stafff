import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../client/src/services/api';
import { useAuth } from '../client/src/context/AuthContext';
import '../client/src/styles/auth.css';

export default function EmployeeLoginPage() {
  const [employeeId, setEmployeeId] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();
  const { loginSuccess } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: employeeId,
          password
        })
      });
      loginSuccess(data, employeeId, 'employee');
      sessionStorage.setItem('activePortalTabId', 'dashboard');
      if (remember) {
        localStorage.setItem('rememberEmpId', employeeId);
      }
      navigate('/portal/dashboard');
    } catch (err) {
      setError(err.message || 'Unable to login. Check your credentials or server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-header-box">
          <h1>Employee Login</h1>
          <p>Access your company portal</p>
        </div>

        {error && <div className="auth-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="auth-form-group">
            <label htmlFor="employee-id">Employee ID / Email</label>
            <input
              type="text"
              id="employee-id"
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              placeholder="Enter your ID or email"
              required
            />
          </div>

          <div className="auth-form-group">
            <label htmlFor="emp-password">Password</label>
            <input
              type="password"
              id="emp-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              required
            />
          </div>

          <div className="auth-options">
            <label>
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
              />{' '}
              Remember me
            </label>
            <Link to="/forgot-password">Forgot password?</Link>
          </div>

          <button type="submit" className="auth-btn blue" disabled={loading}>
            {loading ? 'Signing In...' : 'Sign In'}
          </button>

          <button
            type="button"
            className="auth-btn blue"
            onClick={() => navigate('/employee-signup')}
          >
            Create Account
          </button>

          <p className="auth-footer-link" style={{ fontSize: '13px', color: '#64748b' }}>
            © 2026 Track-Staff. All rights reserved. • <Link to="/">Home</Link>
          </p>
        </form>
      </div>
    </div>
  );
}
