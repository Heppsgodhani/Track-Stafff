import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import '../client/src/styles/auth.css';

export default function RegisteredConfirmPage() {
  const location = useLocation();
  const state = location.state || {};

  return (
    <div className="auth-page success-bg">
      <div className="reg-success-container">
        <div className="reg-success-card">
          <div className="reg-success-icon">✓</div>

          <h1>Congratulations!</h1>

          <h2>
            {state.companyName
              ? `${state.companyName} is Successfully Registered`
              : 'Your Company is Successfully Registered'}
          </h2>

          <p className="reg-success-message">
            Your company registration has been completed successfully.
            {state.email
              ? ` Your Admin Login account has been created for ${state.email}.`
              : ' Your Admin Login Email and Password have been registered.'}
          </p>

          <div className="reg-email-info">
            <div className="reg-email-icon">✉</div>
            <div>
              <h3>Account Ready</h3>
              <p>Use your registered company email and password to sign in to the Admin Portal.</p>
            </div>
          </div>

          <p style={{ color: '#64748b', fontSize: '13px', marginBottom: '25px' }}>
            You can now sign in and start managing your team, time logs, attendance, and payroll.
          </p>

          <Link to="/login" className="reg-login-btn">
            Go to Login
          </Link>

          <div style={{ color: '#94a3b8', fontSize: '13px', marginTop: '25px' }}>
            Thank you for registering with us!
          </div>
        </div>
      </div>
    </div>
  );
}
