import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';

import HomePage from '../../HomePage';
import AdminLoginPage from '../../Admin/AdminLoginPage';
import EmployeeLoginPage from '../../Employee/EmployeeLoginPage';
import EmployeeSignupPage from '../../Employee/EmployeeSignupPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import RegisterCompanyPage from '../../Admin/RegisterCompanyPage';
import RegisteredConfirmPage from '../../Admin/RegisteredConfirmPage';
import PortalPage from './pages/PortalPage';

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/hello.html" element={<Navigate to="/" replace />} />

            <Route path="/login" element={<AdminLoginPage />} />
            <Route path="/login.html" element={<Navigate to="/login" replace />} />

            <Route path="/employee-login" element={<EmployeeLoginPage />} />
            <Route path="/employee-login.html" element={<Navigate to="/employee-login" replace />} />

            <Route path="/employee-signup" element={<EmployeeSignupPage />} />

            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/forgot-password.html" element={<Navigate to="/forgot-password" replace />} />

            <Route path="/register-company" element={<RegisterCompanyPage />} />
            <Route
              path="/registeryourcompany.html"
              element={<Navigate to="/register-company" replace />}
            />

            <Route path="/registered-confirm" element={<RegisteredConfirmPage />} />
            <Route
              path="/registeredconferm.html"
              element={<Navigate to="/registered-confirm" replace />}
            />

            <Route path="/portal" element={<PortalPage />} />
            <Route path="/portal/:tab" element={<PortalPage />} />
            <Route
              path="/admin-dashboard"
              element={<PortalPage defaultTab="dashboard" defaultRole="admin" />}
            />
            <Route path="/profile.html" element={<Navigate to="/portal" replace />} />
            <Route path="/team-management" element={<PortalPage defaultTab="team" />} />
            <Route
              path="/team-management.html"
              element={<Navigate to="/team-management" replace />}
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}
