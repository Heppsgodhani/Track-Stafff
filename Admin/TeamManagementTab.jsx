import React, { useState, useEffect, useCallback } from 'react';
import { apiRequest } from '../client/src/services/api';
import { useAuth } from '../client/src/context/AuthContext';
import { useToast } from '../client/src/context/ToastContext';

const AVATAR_COLORS = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4'];

const AVATAR_PRESETS = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80'
];

function getInitials(name) {
  if (!name) return 'TM';
  const parts = name.trim().split(' ');
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function getDeptClass(dept) {
  const map = {
    Engineering: 'dept-engineering',
    Design: 'dept-design',
    Product: 'dept-product',
    Marketing: 'dept-marketing',
    HR: 'dept-hr',
    QA: 'dept-qa',
    Finance: 'dept-finance'
  };
  return map[dept] || 'dept-engineering';
}

function MemberAvatar({ member }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [member.avatar]);

  if (member.avatar && !failed) {
    return (
      <img
        src={member.avatar}
        alt={member.name}
        className="avatar-img"
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <div className="avatar-fallback" style={{ background: member.avatarColor || '#452d73' }}>
      {getInitials(member.name)}
    </div>
  );
}

export default function TeamManagementTab() {
  const { user, portalRole } = useAuth();
  const { showToast } = useToast();
  const adminCompanyEmail =
    portalRole === 'admin' ? (user?.companyEmail || user?.email || '').trim().toLowerCase() : '';

  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Modals
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingMemberId, setEditingMemberId] = useState(null);
  const [detailMember, setDetailMember] = useState(null);
  const [deleteMember, setDeleteMember] = useState(null);
  const [deleteAllOpen, setDeleteAllOpen] = useState(false);

  const [formState, setFormState] = useState({
    name: '',
    email: '',
    role: '',
    department: 'Engineering',
    status: 'active',
    phone: '',
    location: '',
    avatar: '',
    skills: '',
    bio: ''
  });

  const fetchMembers = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      localStorage.removeItem('company_team_members');
    } catch (e) {}
    try {
      const query = adminCompanyEmail
        ? `?companyEmail=${encodeURIComponent(adminCompanyEmail)}`
        : '';
      const data = await apiRequest(`/team${query}`);
      if (Array.isArray(data)) {
        setMembers(data);
      } else if (!silent) {
        setMembers([]);
      }
    } catch (err) {
      if (!silent) setMembers([]);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [adminCompanyEmail]);

  useEffect(() => {
    fetchMembers();
  }, [fetchMembers]);

  const filteredMembers = members.filter((member) => {
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      member.name.toLowerCase().includes(q) ||
      member.role.toLowerCase().includes(q) ||
      member.email.toLowerCase().includes(q) ||
      (member.skills && member.skills.some((s) => s.toLowerCase().includes(q)));

    const matchesDept = deptFilter === 'all' || member.department === deptFilter;
    const matchesStatus = statusFilter === 'all' || member.status === statusFilter;

    return matchesSearch && matchesDept && matchesStatus;
  });

  const totalMembers = members.length;
  const activeCount = members.filter((m) => m.status === 'active').length;
  const onLeaveCount = members.filter((m) => m.status === 'leave').length;
  const deptCount = new Set(members.map((m) => m.department)).size;

  const openAddModal = () => {
    setEditingMemberId(null);
    setFormState({
      name: '',
      email: '',
      role: '',
      department: 'Engineering',
      status: 'active',
      phone: '',
      location: '',
      avatar: '',
      skills: '',
      bio: ''
    });
    setFormModalOpen(true);
  };

  const openEditModal = (member) => {
    setEditingMemberId(member.id);
    setFormState({
      name: member.name || '',
      email: member.email || '',
      role: member.role || '',
      department: member.department || 'Engineering',
      status: member.status || 'active',
      phone: member.phone || '',
      location: member.location || '',
      avatar: member.avatar || '',
      skills: (member.skills || []).join(', '),
      bio: member.bio || ''
    });
    setFormModalOpen(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    const skills = formState.skills
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (editingMemberId) {
      try {
        const updated = await apiRequest(`/team/${editingMemberId}`, {
          method: 'PUT',
          body: JSON.stringify({
            name: formState.name.trim(),
            email: formState.email.trim(),
            role: formState.role.trim(),
            department: formState.department,
            status: formState.status,
            phone: formState.phone.trim(),
            location: formState.location.trim(),
            avatar: formState.avatar.trim(),
            skills,
            bio: formState.bio.trim()
          })
        });
        setMembers((prev) => prev.map((m) => (m.id === editingMemberId ? updated : m)));
        showToast(`${formState.name}'s profile updated successfully!`, 'success');
      } catch (err) {
        showToast(err.message || 'Error updating member', 'danger');
      }
    } else {
      const randomColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
      try {
        const created = await apiRequest('/team', {
          method: 'POST',
          body: JSON.stringify({
            name: formState.name.trim(),
            email: formState.email.trim(),
            role: formState.role.trim(),
            department: formState.department,
            status: formState.status,
            phone: formState.phone.trim(),
            location: formState.location.trim() || 'Headquarters',
            avatar: formState.avatar.trim(),
            avatarColor: randomColor,
            skills,
            bio: formState.bio.trim() || 'No biography provided yet.',
            ...(adminCompanyEmail ? { companyEmail: adminCompanyEmail } : {})
          })
        });
        setMembers((prev) => [created, ...prev]);
        showToast(`Welcome ${formState.name} to the team!`, 'success');
      } catch (err) {
        showToast(err.message || 'Error adding member', 'danger');
      }
    }
    setFormModalOpen(false);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteMember) return;
    const targetId = deleteMember.id || deleteMember._id;
    try {
      await apiRequest(`/team/${encodeURIComponent(targetId)}`, { method: 'DELETE' });
      setMembers((prev) =>
        prev.filter((m) => m.id !== deleteMember.id && m._id !== deleteMember._id)
      );
      showToast(`${deleteMember.name} has been permanently removed from the team.`, 'danger');
      fetchMembers(true);
    } catch (err) {
      showToast(err.message || 'Error removing member', 'danger');
    }
    setDeleteMember(null);
  };

  const handleDeleteAllConfirm = async () => {
    try {
      const query = adminCompanyEmail
        ? `?companyEmail=${encodeURIComponent(adminCompanyEmail)}`
        : '';
      await apiRequest(`/team${query}`, { method: 'DELETE' });
      setMembers([]);
      showToast('All team members have been permanently deleted.', 'danger');
    } catch (err) {
      if (err.status === 404) {
        showToast('Please restart your backend server (Ctrl+C, then npm run dev) to apply the delete fix.', 'danger');
      } else {
        showToast(err.message || 'Error deleting all members', 'danger');
      }
    }
    setDeleteAllOpen(false);
  };

  return (
    <div className="tab-content">
      <div
        className="page-header"
        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px' }}
      >
        <div>
          <div>Team Management</div>
          <div style={{ fontSize: '14px', fontWeight: 'normal', color: '#e9e1ff', marginTop: '4px' }}>
            Directory, departmental distribution and member roles
          </div>
        </div>
      </div>

      <div className="white-card">
        <div className="team-container">
          {/* STATS CARDS */}
          <div className="team-stats-grid">
            <div className="team-stat-card">
              <div className="team-stat-icon purple">👥</div>
              <div className="team-stat-details">
                <div className="stat-value">{totalMembers}</div>
                <div className="stat-label">Total Members</div>
              </div>
            </div>
            <div className="team-stat-card">
              <div className="team-stat-icon green">⚡</div>
              <div className="team-stat-details">
                <div className="stat-value">{activeCount}</div>
                <div className="stat-label">Active Now</div>
              </div>
            </div>
            <div className="team-stat-card">
              <div className="team-stat-icon amber">🏖️</div>
              <div className="team-stat-details">
                <div className="stat-value">{onLeaveCount}</div>
                <div className="stat-label">On Leave</div>
              </div>
            </div>
            <div className="team-stat-card">
              <div className="team-stat-icon blue">🏢</div>
              <div className="team-stat-details">
                <div className="stat-value">{deptCount}</div>
                <div className="stat-label">Departments</div>
              </div>
            </div>
          </div>

          {/* TOOLBAR */}
          <div className="team-toolbar">
            <div className="toolbar-left">
              <div className="search-wrapper">
                <svg viewBox="0 0 24 24">
                  <circle cx="11" cy="11" r="8"></circle>
                  <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
                <input
                  type="text"
                  className="search-input"
                  placeholder="Search by name, role, email..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <select
                className="filter-select"
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
              >
                <option value="all">All Departments</option>
                <option value="Engineering">Engineering</option>
                <option value="Design">Design</option>
                <option value="Product">Product</option>
                <option value="Marketing">Marketing</option>
                <option value="HR">Human Resources</option>
                <option value="QA">Quality Assurance</option>
              </select>

              <select
                className="filter-select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="away">Away / Remote</option>
                <option value="leave">On Leave</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>

            <div className="toolbar-right">
              <div className="view-switch">
                <button
                  type="button"
                  className={`view-btn ${viewMode === 'grid' ? 'active' : ''}`}
                  onClick={() => setViewMode('grid')}
                >
                  <svg viewBox="0 0 24 24">
                    <rect x="3" y="3" width="7" height="7"></rect>
                    <rect x="14" y="3" width="7" height="7"></rect>
                    <rect x="14" y="14" width="7" height="7"></rect>
                    <rect x="3" y="14" width="7" height="7"></rect>
                  </svg>
                  Grid
                </button>
                <button
                  type="button"
                  className={`view-btn ${viewMode === 'table' ? 'active' : ''}`}
                  onClick={() => setViewMode('table')}
                >
                  <svg viewBox="0 0 24 24">
                    <line x1="8" y1="6" x2="21" y2="6"></line>
                    <line x1="8" y1="12" x2="21" y2="12"></line>
                    <line x1="8" y1="18" x2="21" y2="18"></line>
                    <line x1="3" y1="6" x2="3.01" y2="6"></line>
                    <line x1="3" y1="12" x2="3.01" y2="12"></line>
                    <line x1="3" y1="18" x2="3.01" y2="18"></line>
                  </svg>
                  Table
                </button>
              </div>

              <button type="button" className="btn btn-primary" onClick={openAddModal}>
                + Add Member
              </button>

              {members.length > 0 && (
                <button
                  type="button"
                  className="btn"
                  style={{ background: '#ef4444', color: '#fff' }}
                  onClick={() => setDeleteAllOpen(true)}
                >
                  Delete All
                </button>
              )}
            </div>
          </div>

          {loading ? (
            <div className="empty-state">
              <p>Loading team directory from MongoDB...</p>
            </div>
          ) : filteredMembers.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">🔍</div>
              <h3>No team members found</h3>
              <p>No members match your current filters. Adjust your query or add a new team member.</p>
              <button type="button" className="btn btn-primary" onClick={openAddModal}>
                Add New Member
              </button>
            </div>
          ) : viewMode === 'grid' ? (
            <div className="team-grid-view">
              {filteredMembers.map((member) => {
                const statusCap = member.status.charAt(0).toUpperCase() + member.status.slice(1);
                return (
                  <div key={member.id} className="team-card">
                    <div className="card-top">
                      <div className="avatar-wrapper">
                        <MemberAvatar member={member} />
                        <span className={`status-dot ${member.status}`}></span>
                      </div>
                      <span className={`status-badge ${member.status}`}>{statusCap}</span>
                    </div>

                    <div className="card-body">
                      <div className="member-name">{member.name}</div>
                      <div className="member-role">{member.role}</div>
                      <span className={`dept-badge ${getDeptClass(member.department)}`}>
                        {member.department}
                      </span>

                      <div className="member-contacts">
                        <a href={`mailto:${member.email}`} className="contact-row">
                          <svg viewBox="0 0 24 24">
                            <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
                            <polyline points="22,6 12,13 2,6"></polyline>
                          </svg>
                          <span>{member.email}</span>
                        </a>
                        {member.phone && (
                          <a href={`tel:${member.phone}`} className="contact-row">
                            <svg viewBox="0 0 24 24">
                              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
                            </svg>
                            <span>{member.phone}</span>
                          </a>
                        )}
                      </div>

                      {member.skills && member.skills.length > 0 && (
                        <div className="skills-tags">
                          {member.skills.slice(0, 3).map((skill, idx) => (
                            <span key={idx} className="skill-tag">
                              {skill}
                            </span>
                          ))}
                          {member.skills.length > 3 && (
                            <span className="skill-tag">+{member.skills.length - 3}</span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="card-actions">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setDetailMember(member)}
                      >
                        View Profile
                      </button>
                      <div className="card-actions-right">
                        <button
                          type="button"
                          className="btn-icon"
                          title="Edit Member"
                          onClick={() => openEditModal(member)}
                        >
                          ✏️
                        </button>
                        <button
                          type="button"
                          className="btn-icon delete"
                          title="Delete Member"
                          onClick={() => setDeleteMember(member)}
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="team-table-view">
              <div className="table-responsive">
                <table className="team-table">
                  <thead>
                    <tr>
                      <th>Team Member</th>
                      <th>Role / Designation</th>
                      <th>Department</th>
                      <th>Status</th>
                      <th>Phone</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredMembers.map((member) => {
                      const statusCap = member.status.charAt(0).toUpperCase() + member.status.slice(1);
                      return (
                        <tr key={member.id}>
                          <td>
                            <div className="table-member-cell">
                              <div className="table-avatar">
                                <MemberAvatar member={member} />
                                <span className={`status-dot ${member.status}`}></span>
                              </div>
                              <div className="table-name-wrap">
                                <div className="table-name">{member.name}</div>
                                <div className="table-email">{member.email}</div>
                              </div>
                            </div>
                          </td>
                          <td>
                            <strong>{member.role}</strong>
                          </td>
                          <td>
                            <span className={`dept-badge ${getDeptClass(member.department)}`}>
                              {member.department}
                            </span>
                          </td>
                          <td>
                            <span className={`status-badge ${member.status}`}>{statusCap}</span>
                          </td>
                          <td>{member.phone || '-'}</td>
                          <td>
                            <div className="table-actions">
                              <button
                                type="button"
                                className="btn-icon"
                                title="View Profile"
                                onClick={() => setDetailMember(member)}
                              >
                                👁️
                              </button>
                              <button
                                type="button"
                                className="btn-icon"
                                title="Edit Member"
                                onClick={() => openEditModal(member)}
                              >
                                ✏️
                              </button>
                              <button
                                type="button"
                                className="btn-icon delete"
                                title="Delete Member"
                                onClick={() => setDeleteMember(member)}
                              >
                                🗑️
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Member Modal */}
      {formModalOpen && (
        <div
          className="modal-overlay active"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setFormModalOpen(false);
          }}
        >
          <div className="modal-card">
            <div className="modal-header">
              <h3>{editingMemberId ? 'Edit Team Member' : 'Add New Team Member'}</h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setFormModalOpen(false)}
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleFormSubmit}>
              <div className="modal-body">
                <div className="form-grid">
                  <div>
                    <label className="form-label">
                      Full Name <span className="req">*</span>
                    </label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. Aarav Sharma"
                      value={formState.name}
                      onChange={(e) => setFormState((p) => ({ ...p, name: e.target.value }))}
                      required
                    />
                  </div>

                  <div>
                    <label className="form-label">
                      Email Address <span className="req">*</span>
                    </label>
                    <input
                      type="email"
                      className="form-input"
                      placeholder="e.g. aarav@company.com"
                      value={formState.email}
                      onChange={(e) => setFormState((p) => ({ ...p, email: e.target.value }))}
                      required
                    />
                  </div>

                  <div>
                    <label className="form-label">
                      Designation / Role <span className="req">*</span>
                    </label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. Senior Frontend Dev"
                      value={formState.role}
                      onChange={(e) => setFormState((p) => ({ ...p, role: e.target.value }))}
                      required
                    />
                  </div>

                  <div>
                    <label className="form-label">
                      Department <span className="req">*</span>
                    </label>
                    <select
                      className="form-select"
                      value={formState.department}
                      onChange={(e) => setFormState((p) => ({ ...p, department: e.target.value }))}
                      required
                    >
                      <option value="Engineering">Engineering</option>
                      <option value="Design">Design</option>
                      <option value="Product">Product</option>
                      <option value="Marketing">Marketing</option>
                      <option value="HR">Human Resources</option>
                      <option value="QA">Quality Assurance</option>
                    </select>
                  </div>

                  <div>
                    <label className="form-label">
                      Current Status <span className="req">*</span>
                    </label>
                    <select
                      className="form-select"
                      value={formState.status}
                      onChange={(e) => setFormState((p) => ({ ...p, status: e.target.value }))}
                      required
                    >
                      <option value="active">Active</option>
                      <option value="away">Away / Remote</option>
                      <option value="leave">On Leave</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>

                  <div>
                    <label className="form-label">Phone Number</label>
                    <input
                      type="tel"
                      className="form-input"
                      placeholder="+91 98765 43210"
                      value={formState.phone}
                      onChange={(e) => setFormState((p) => ({ ...p, phone: e.target.value }))}
                    />
                  </div>

                  <div className="form-full">
                    <label className="form-label">Location / City</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. Mumbai, India or Remote"
                      value={formState.location}
                      onChange={(e) => setFormState((p) => ({ ...p, location: e.target.value }))}
                    />
                  </div>

                  <div className="form-full">
                    <label className="form-label">Avatar Image URL (or pick a preset)</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="https://example.com/photo.jpg"
                      value={formState.avatar}
                      onChange={(e) => setFormState((p) => ({ ...p, avatar: e.target.value }))}
                    />
                    <div className="avatar-preset-row">
                      <span style={{ fontSize: '12px', color: '#64748b' }}>Presets:</span>
                      {AVATAR_PRESETS.map((url, idx) => (
                        <div
                          key={idx}
                          className={`avatar-preset-option ${formState.avatar === url ? 'selected' : ''}`}
                          onClick={() => setFormState((p) => ({ ...p, avatar: url }))}
                        >
                          <img src={url} alt={`Preset ${idx + 1}`} />
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="form-full">
                    <label className="form-label">Skills (Comma-separated)</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. React, Node.js, UI/UX, Docker"
                      value={formState.skills}
                      onChange={(e) => setFormState((p) => ({ ...p, skills: e.target.value }))}
                    />
                  </div>

                  <div className="form-full">
                    <label className="form-label">Bio / Notes</label>
                    <textarea
                      className="form-textarea"
                      placeholder="Brief summary of experience or responsibilities..."
                      value={formState.bio}
                      onChange={(e) => setFormState((p) => ({ ...p, bio: e.target.value }))}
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
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ minWidth: '140px', fontWeight: 700 }}
                >
                  {editingMemberId ? 'Save Changes' : '+ Add Member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {detailMember && (
        <div
          className="modal-overlay active"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDetailMember(null);
          }}
        >
          <div className="modal-card" style={{ maxWidth: '520px' }}>
            <div className="modal-header">
              <h3>Team Member Profile</h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setDetailMember(null)}
              >
                &times;
              </button>
            </div>

            <div className="modal-body">
              <div className="profile-detail-card">
                <div className="profile-detail-avatar">
                  <MemberAvatar member={detailMember} />
                </div>
                <div className="profile-detail-name">{detailMember.name}</div>
                <div className="profile-detail-role">{detailMember.role}</div>
                <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', marginBottom: '16px' }}>
                  <span className={`dept-badge ${getDeptClass(detailMember.department)}`}>
                    {detailMember.department}
                  </span>
                  <span className={`status-badge ${detailMember.status}`}>
                    {detailMember.status.charAt(0).toUpperCase() + detailMember.status.slice(1)}
                  </span>
                </div>

                <div className="profile-meta-grid">
                  <div className="profile-meta-item">
                    <div className="meta-label">Employee ID</div>
                    <div className="meta-val">{detailMember.id}</div>
                  </div>
                  <div className="profile-meta-item">
                    <div className="meta-label">Joined Date</div>
                    <div className="meta-val">{detailMember.joinedDate || 'Recent'}</div>
                  </div>
                  <div className="profile-meta-item">
                    <div className="meta-label">Email</div>
                    <div className="meta-val">
                      <a
                        href={`mailto:${detailMember.email}`}
                        style={{ color: '#452d73', textDecoration: 'none' }}
                      >
                        {detailMember.email}
                      </a>
                    </div>
                  </div>
                  <div className="profile-meta-item">
                    <div className="meta-label">Phone</div>
                    <div className="meta-val">{detailMember.phone || 'N/A'}</div>
                  </div>
                  <div className="profile-meta-item" style={{ gridColumn: '1 / -1' }}>
                    <div className="meta-label">Base Location</div>
                    <div className="meta-val">{detailMember.location || 'Remote'}</div>
                  </div>
                </div>

                <div className="profile-bio-box">
                  <h4>About &amp; Responsibilities</h4>
                  <p>{detailMember.bio || 'No personal bio added yet.'}</p>
                </div>

                <div style={{ textAlign: 'left' }}>
                  <h4
                    style={{
                      fontSize: '13px',
                      textTransform: 'uppercase',
                      color: '#64748b',
                      letterSpacing: '0.5px',
                      marginBottom: '8px'
                    }}
                  >
                    Key Skills
                  </h4>
                  <div className="skills-tags">
                    {detailMember.skills && detailMember.skills.length > 0 ? (
                      detailMember.skills.map((s, idx) => (
                        <span key={idx} className="skill-tag">
                          {s}
                        </span>
                      ))
                    ) : (
                      <span style={{ color: '#94a3b8', fontSize: '13px' }}>No skills specified</span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDetailMember(null)}
              >
                Close
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  const target = detailMember;
                  setDetailMember(null);
                  openEditModal(target);
                }}
              >
                Edit Member
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteMember && (
        <div
          className="modal-overlay active"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDeleteMember(null);
          }}
        >
          <div className="modal-card" style={{ maxWidth: '440px' }}>
            <div className="modal-header">
              <h3 style={{ color: '#ef4444' }}>Remove Team Member</h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setDeleteMember(null)}
              >
                &times;
              </button>
            </div>
            <div className="modal-body" style={{ paddingTop: '16px' }}>
              <p style={{ fontSize: '15px', color: '#334155', lineHeight: 1.5 }}>
                Are you sure you want to remove <strong>{deleteMember.name}</strong> from your team?
                This action cannot be undone.
              </p>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDeleteMember(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn"
                style={{ background: '#ef4444', color: '#fff' }}
                onClick={handleDeleteConfirm}
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete All Confirmation Modal */}
      {deleteAllOpen && (
        <div
          className="modal-overlay active"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDeleteAllOpen(false);
          }}
        >
          <div className="modal-card" style={{ maxWidth: '440px' }}>
            <div className="modal-header">
              <h3 style={{ color: '#ef4444' }}>Delete All Team Members</h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setDeleteAllOpen(false)}
              >
                &times;
              </button>
            </div>
            <div className="modal-body" style={{ paddingTop: '16px' }}>
              <p style={{ fontSize: '15px', color: '#334155', lineHeight: 1.5 }}>
                Are you sure you want to permanently delete all <strong>{members.length}</strong>{' '}
                team members? They will not be re-added automatically.
              </p>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDeleteAllOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn"
                style={{ background: '#ef4444', color: '#fff' }}
                onClick={handleDeleteAllConfirm}
              >
                Yes, Delete All
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
