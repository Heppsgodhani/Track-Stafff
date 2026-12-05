import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../services/api';
import '../styles/auth.css';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [verified, setVerified] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);
    try {
      const data = await apiRequest('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({
          email,
          ...(verified && newPassword ? { newPassword } : {})
        })
      });

      if (verified && newPassword) {
        setMessage(data.message);
        setTimeout(() => navigate('/login'), 1500);
      } else {
        setVerified(true);
        setMessage(data.message);
      }
    } catch (err) {
      setError(err.message || 'Unable to process request');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page light-bg">
      <div className="auth-card centered">
        <div className="auth-icon-circle">
          <svg viewBox="0 0 24 24">
            <path d="M12 17a2 2 0 0 0 2-2 2 2 0 0 0-2-2 2 2 0 0 0-2 2 2 2 0 0 0 2 2m6-9a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2h1V6a5 5 0 0 1 5-5 5 5 0 0 1 5 5v2h1m-6-5a3 3 0 0 0-3 3v2h6V6a3 3 0 0 0-3-3z" />
          </svg>
        </div>

        <h1 style={{ fontSize: '26px', color: '#1a1a2e', marginBottom: '12px' }}>Forgot Password?</h1>
        <p style={{ color: '#666', fontSize: '15px', lineHeight: 1.5, marginBottom: '26px' }}>
          Enter your email address to verify your account and reset your password.
        </p>

        {error && <div className="auth-error">{error}</div>}
        {message && <div className="auth-success-msg">{message}</div>}

        <form onSubmit={handleSubmit}>
          <div className="auth-form-group">
            <label htmlFor="reset-email">Email Address</label>
            <input
              type="email"
              id="reset-email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
              disabled={verified}
            />
          </div>

          {verified && (
            <div className="auth-form-group">
              <label htmlFor="new-password">New Password</label>
              <input
                type="password"
                id="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 characters"
                minLength={8}
                required
              />
            </div>
          )}

          <button type="submit" className="auth-btn" disabled={loading}>
            {loading ? 'Processing...' : verified ? 'Update Password' : 'Send Reset Link'}
          </button>
        </form>

        <div className="auth-footer-link">
          <Link to="/login">← Back to Login</Link>
        </div>
      </div>
    </div>
  );
}
