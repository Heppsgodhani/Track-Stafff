import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiRequest } from '../services/api';

const AuthContext = createContext(null);

export const DEFAULT_USER_PROFILE = {
  fullName: 'Rahul Sharma',
  email: 'rahul.sharma@company.com',
  companyEmail: '',
  phone: '+91 98765 43210',
  photo: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300&auto=format&fit=crop&q=80',
  employeeId: 'EMP-USR-101',
  role: 'Senior Full Stack Engineer',
  department: 'Engineering',
  location: 'Bengaluru, India',
  joinedDate: 'January 15, 2023',
  employmentType: 'Full-Time (Permanent)',
  status: 'Active',
  address: {
    street: 'Flat 402, Green Glen Layout, Outer Ring Road',
    city: 'Bengaluru',
    state: 'Karnataka',
    postalCode: '560103',
    country: 'India'
  },
  dob: '1994-08-22',
  gender: 'Male',
  bloodGroup: 'O+',
  emergencyContact: {
    name: 'Sunita Sharma',
    relation: 'Spouse',
    phone: '+91 98111 22334'
  },
  bio: 'Senior Full Stack Engineer building high-performance web systems, distributed architectures, and modern corporate portals. Passionate about JavaScript, React, and scalable Node.js microservices.',
  skills: ['JavaScript', 'React', 'Node.js', 'MongoDB', 'Express', 'REST APIs']
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = sessionStorage.getItem('userProfile');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    const name = sessionStorage.getItem('userName');
    return {
      ...DEFAULT_USER_PROFILE,
      ...(name ? { fullName: name } : {})
    };
  });

  const [token, setToken] = useState(() => sessionStorage.getItem('authToken') || '');
  const [portalRole, setPortalRole] = useState(() => {
    const savedRole = sessionStorage.getItem('portalRole');
    if (savedRole === 'admin' || savedRole === 'employee') return savedRole;
    return 'employee';
  });

  const syncProfileFromServer = useCallback(async () => {
    const activeToken = sessionStorage.getItem('authToken');
    const savedEmail = sessionStorage.getItem('userEmail');
    if (!activeToken && !savedEmail) return;

    try {
      const query = savedEmail ? `?email=${encodeURIComponent(savedEmail)}` : '';
      const data = await apiRequest(`/auth/profile${query}`);
      if (data?.profile) {
        const merged = {
          ...DEFAULT_USER_PROFILE,
          ...data.profile,
          fullName: data.profile.fullName || data.profile.fullname || data.profile.name || DEFAULT_USER_PROFILE.fullName,
          companyEmail: data.profile.companyEmail || '',
          phone: data.profile.mobile || data.profile.phone || DEFAULT_USER_PROFILE.phone,
          address: {
            ...DEFAULT_USER_PROFILE.address,
            ...(data.profile.address || {})
          },
          emergencyContact: {
            ...DEFAULT_USER_PROFILE.emergencyContact,
            ...(data.profile.emergencyContact || {})
          }
        };
        setUser(merged);
        sessionStorage.setItem('userProfile', JSON.stringify(merged));
        sessionStorage.setItem('userName', merged.fullName);
        if (merged.email) sessionStorage.setItem('userEmail', merged.email);
      }
    } catch (err) {
      // Keep local fallback if user hasn't logged in with token yet
    }
  }, []);

  useEffect(() => {
    syncProfileFromServer();
  }, [syncProfileFromServer]);

  const loginSuccess = useCallback((data, fallbackEmail, roleOverride = null) => {
    const newToken = data.token || '';
    if (newToken) {
      sessionStorage.setItem('authToken', newToken);
      setToken(newToken);
    }

    const serverUser = data.user || {};
    const displayName = data.name || serverUser.fullName || serverUser.fullname || serverUser.name || fallbackEmail;
    const email = serverUser.email || fallbackEmail || '';
    const resolvedRole =
      roleOverride === 'admin' || roleOverride === 'employee'
        ? roleOverride
        : serverUser.accountType === 'admin'
        ? 'admin'
        : 'employee';

    const merged = {
      ...DEFAULT_USER_PROFILE,
      ...serverUser,
      fullName: displayName,
      email: email || DEFAULT_USER_PROFILE.email,
      companyEmail: serverUser.companyEmail || '',
      phone: serverUser.mobile || serverUser.phone || DEFAULT_USER_PROFILE.phone,
      address: {
        ...DEFAULT_USER_PROFILE.address,
        ...(serverUser.address || {})
      },
      emergencyContact: {
        ...DEFAULT_USER_PROFILE.emergencyContact,
        ...(serverUser.emergencyContact || {})
      }
    };

    sessionStorage.setItem('userName', displayName);
    if (email) sessionStorage.setItem('userEmail', email);
    sessionStorage.setItem('userProfile', JSON.stringify(merged));
    sessionStorage.setItem('portalRole', resolvedRole);
    setPortalRole(resolvedRole);
    setUser(merged);
  }, []);

  const updateUserProfile = useCallback(async (updatedProfile) => {
    const nextProfile = {
      ...user,
      ...updatedProfile
    };
    setUser(nextProfile);
    sessionStorage.setItem('userProfile', JSON.stringify(nextProfile));
    if (nextProfile.fullName) sessionStorage.setItem('userName', nextProfile.fullName);
    if (nextProfile.email) sessionStorage.setItem('userEmail', nextProfile.email);

    try {
      const res = await apiRequest('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          ...nextProfile,
          currentEmail: user.email
        })
      });
      if (res?.profile) {
        const synced = {
          ...nextProfile,
          ...res.profile,
          fullName: res.profile.fullName || nextProfile.fullName,
          phone: res.profile.mobile || res.profile.phone || nextProfile.phone
        };
        setUser(synced);
        sessionStorage.setItem('userProfile', JSON.stringify(synced));
      }
    } catch (err) {
      console.warn('Could not sync profile to backend:', err.message);
    }
  }, [user]);

  const logout = useCallback(() => {
    sessionStorage.removeItem('authToken');
    sessionStorage.removeItem('userName');
    sessionStorage.removeItem('userEmail');
    sessionStorage.removeItem('userProfile');
    sessionStorage.removeItem('portalRole');
    sessionStorage.removeItem('activePortalTabId');
    setToken('');
    setPortalRole('employee');
    setUser(DEFAULT_USER_PROFILE);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        portalRole,
        setPortalRole,
        loginSuccess,
        updateUserProfile,
        logout,
        syncProfileFromServer
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
