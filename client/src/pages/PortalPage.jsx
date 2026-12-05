import React, { useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import AdminPortalPage from '../../../Admin/AdminPortalPage';
import EmployeePortalPage from '../../../Employee/EmployeePortalPage';

export default function PortalPage({ defaultTab = null, defaultRole = null }) {
  const { portalRole, setPortalRole } = useAuth();
  const activeRole = defaultRole || portalRole;

  useEffect(() => {
    if (defaultRole && defaultRole !== portalRole) {
      setPortalRole(defaultRole);
      try {
        sessionStorage.setItem('portalRole', defaultRole);
      } catch (e) {}
    }
  }, [defaultRole, portalRole, setPortalRole]);

  return activeRole === 'admin' ? (
    <AdminPortalPage defaultTab={defaultTab} />
  ) : (
    <EmployeePortalPage defaultTab={defaultTab} />
  );
}
