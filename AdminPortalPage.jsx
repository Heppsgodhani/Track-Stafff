import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../client/src/context/AuthContext';
import AdminDashboardTab from './AdminDashboardTab';
import LeaveManagementTab from './LeaveManagementTab';
import TeamManagementTab from './TeamManagementTab';
import TimeLogsTab from './TimeLogsTab';
import SalaryManagementTab from './SalaryManagementTab';
import AttendanceManagementTab from './AttendanceManagementTab';
import ProfileTab from './ProfileTab';
import '../client/src/styles/dashboard.css';
import '../client/src/styles/team-management.css';
import '../client/src/styles/timelogs.css';
import '../client/src/styles/salary.css';
import '../client/src/styles/profile.css';

const ADMIN_TABS = [
  { id: 'dashboard', label: 'Dashboard', icon: '🖥️' },
  { id: 'leave', label: 'Leave Management', icon: '📅' },
  { id: 'team', label: 'Team Management', icon: '👥' },
  { id: 'timelogs', label: 'Time Logs', icon: '⏳' },
  { id: 'salary', label: 'Salary Management', icon: '💳' },
  { id: 'attendance', label: 'Attendance Management', icon: '🗓️' },
  { id: 'profile', label: 'Profile', icon: '👤' }
];

export default function AdminPortalPage({ defaultTab = null }) {
  const { tab } = useParams();
  const navigate = useNavigate();
  const { logout } = useAuth();

  const initialTab =
    defaultTab ||
    (tab && ADMIN_TABS.some((t) => t.id === tab) ? tab : sessionStorage.getItem('activePortalTabId')) ||
    'dashboard';

  const [activeTab, setActiveTab] = useState(initialTab);

  useEffect(() => {
    if (defaultTab) {
      setActiveTab(defaultTab);
    } else if (tab && ADMIN_TABS.some((t) => t.id === tab)) {
      setActiveTab(tab);
    }
  }, [tab, defaultTab]);

  const handleTabSwitch = (tabId) => {
    setActiveTab(tabId);
    try {
      sessionStorage.setItem('activePortalTabId', tabId);
    } catch (e) {}
    navigate(`/portal/${tabId}`);
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case 'leave':
        return <LeaveManagementTab />;
      case 'team':
        return <TeamManagementTab />;
      case 'timelogs':
        return <TimeLogsTab />;
      case 'salary':
        return <SalaryManagementTab />;
      case 'attendance':
        return <AttendanceManagementTab />;
      case 'profile':
        return <ProfileTab />;
      case 'dashboard':
      default:
        return <AdminDashboardTab />;
    }
  };

  return (
    <div className="portal-shell">
      <div className="layout">
        <aside className="sidebar">
          <div className="logo-wrap">
            <img src="/img/TSlogo.png" alt="TS logo" />
          </div>
          <hr />
          <ul className="menu">
            {ADMIN_TABS.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className={activeTab === item.id ? 'active' : ''}
                  onClick={() => handleTabSwitch(item.id)}
                >
                  <span className="ico">{item.icon}</span> {item.label}
                </button>
              </li>
            ))}
          </ul>
          <hr />
          <ul className="menu">
            <li>
              <button type="button" onClick={handleLogout}>
                <span className="ico">⏻</span> logout
              </button>
            </li>
          </ul>
        </aside>

        <main>{renderTabContent()}</main>
      </div>
    </div>
  );
}
