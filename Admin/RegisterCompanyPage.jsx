import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../client/src/services/api';
import '../client/src/styles/auth.css';

export default function RegisterCompanyPage() {
  const [form, setForm] = useState({
    companyName: '',
    companyType: '',
    industry: '',
    phone: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
    country: '',
    email: '',
    password: '',
    confirmPassword: ''
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await apiRequest('/auth/register-company', {
        method: 'POST',
        body: JSON.stringify(form)
      });
      navigate('/registered-confirm', {
        state: { companyName: form.companyName, email: form.email }
      });
    } catch (err) {
      setError(err.message || 'Failed to register company.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="company-reg-container">
        <div className="company-reg-card">
          <div className="company-reg-header">
            <h1>Register Your Company</h1>
            <p>Create your company account to get started</p>
          </div>

          {error && <div className="auth-error">{error}</div>}

          <form className="company-reg-form" onSubmit={handleSubmit}>
            <div className="auth-form-group">
              <label>Company Name</label>
              <input
                type="text"
                value={form.companyName}
                onChange={handleChange('companyName')}
                placeholder="Enter company name"
                required
              />
            </div>

            <div className="auth-form-group">
              <label>Company Type</label>
              <select value={form.companyType} onChange={handleChange('companyType')} required>
                <option value="">Select company type</option>
                <option>Private Limited</option>
                <option>Public Limited</option>
                <option>Partnership</option>
                <option>LLP</option>
                <option>Proprietorship</option>
              </select>
            </div>

            <div className="auth-form-group">
              <label>Industry</label>
              <input
                type="text"
                value={form.industry}
                onChange={handleChange('industry')}
                placeholder="Enter industry"
                required
              />
            </div>

            <div className="auth-form-group">
              <label>Phone Number</label>
              <input
                type="tel"
                value={form.phone}
                onChange={handleChange('phone')}
                placeholder="Enter phone number"
                required
              />
            </div>

            <div className="auth-form-group full-width">
              <label>Registered Address</label>
              <textarea
                rows="3"
                value={form.address}
                onChange={handleChange('address')}
                placeholder="Enter registered address"
                required
              />
            </div>

            <div className="auth-form-group">
              <label>City</label>
              <input
                type="text"
                value={form.city}
                onChange={handleChange('city')}
                placeholder="Enter city"
                required
              />
            </div>

            <div className="auth-form-group">
              <label>State</label>
              <input
                type="text"
                value={form.state}
                onChange={handleChange('state')}
                placeholder="Enter state"
                required
              />
            </div>

            <div className="auth-form-group">
              <label>Pincode</label>
              <input
                type="text"
                value={form.pincode}
                onChange={handleChange('pincode')}
                placeholder="Enter pincode"
                required
              />
            </div>

            <div className="auth-form-group">
              <label>Country</label>
              <input
                type="text"
                value={form.country}
                onChange={handleChange('country')}
                placeholder="Enter country"
                required
              />
            </div>

            <div className="auth-form-group full-width">
              <label>Email</label>
              <input
                type="email"
                value={form.email}
                onChange={handleChange('email')}
                placeholder="Enter company email"
                required
              />
            </div>

            <div className="auth-form-group">
              <label>Create Password</label>
              <input
                type="password"
                value={form.password}
                onChange={handleChange('password')}
                placeholder="Create password"
                minLength={6}
                required
              />
            </div>

            <div className="auth-form-group">
              <label>Confirm Password</label>
              <input
                type="password"
                value={form.confirmPassword}
                onChange={handleChange('confirmPassword')}
                placeholder="Confirm password"
                minLength={6}
                required
              />
            </div>

            <div className="full-width">
              <button type="submit" className="company-reg-btn" disabled={loading}>
                {loading ? 'Registering Company...' : 'Register Company'}
              </button>
            </div>
          </form>

          <div className="auth-footer-link">
            Already have an account? <Link to="/login">Login</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
