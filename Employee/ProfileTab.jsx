import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../client/src/context/AuthContext';
import { useToast } from '../client/src/context/ToastContext';

function getUserInitials(name) {
  if (!name) return 'US';
  const parts = name.trim().split(' ');
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function compressAndResizeImage(file, maxDimension, quality, callback) {
  const reader = new FileReader();
  reader.onload = function (evt) {
    const img = new Image();
    img.onload = function () {
      let width = img.width;
      let height = img.height;

      if (width > height) {
        if (width > maxDimension) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        }
      } else {
        if (height > maxDimension) {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, width, height);

      callback(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = function () {
      callback(null);
    };
    img.src = evt.target.result;
  };
  reader.readAsDataURL(file);
}

export default function ProfileTab() {
  const { user, updateUserProfile } = useAuth();
  const { showToast } = useToast();
  const fileInputRef = useRef(null);

  const [imgError, setImgError] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  const [formState, setFormState] = useState({
    fullName: '',
    email: '',
    companyEmail: '',
    phone: '',
    dob: '',
    gender: 'Male',
    bloodGroup: 'O+',
    street: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'India',
    emgName: '',
    emgRelation: 'Spouse',
    emgPhone: '',
    bio: '',
    skills: ''
  });

  useEffect(() => {
    setImgError(false);
  }, [user?.photo]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  const openEditModal = () => {
    setFormState({
      fullName: user.fullName || '',
      email: user.email || '',
      companyEmail: user.companyEmail || '',
      phone: user.phone || '',
      dob: user.dob || '',
      gender: user.gender || 'Male',
      bloodGroup: user.bloodGroup || 'O+',
      street: user.address?.street || '',
      city: user.address?.city || '',
      state: user.address?.state || '',
      postalCode: user.address?.postalCode || '',
      country: user.address?.country || 'India',
      emgName: user.emergencyContact?.name || '',
      emgRelation: user.emergencyContact?.relation || 'Spouse',
      emgPhone: user.emergencyContact?.phone || '',
      bio: user.bio || '',
      skills: (user.skills || []).join(', ')
    });
    setModalOpen(true);
  };

  const handlePhotoSelected = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select an image file (JPG, PNG, WebP).', 'info');
      return;
    }

    compressAndResizeImage(file, 280, 0.82, async (compressedDataUrl) => {
      if (!compressedDataUrl) {
        showToast('Failed to process image file.', 'danger');
        return;
      }
      await updateUserProfile({ photo: compressedDataUrl });
      showToast('Profile photo updated & saved successfully!', 'success');
    });

    e.target.value = '';
  };

  const handleRemovePhoto = async () => {
    await updateUserProfile({ photo: '' });
    showToast('Profile photo removed.', 'info');
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!formState.fullName.trim()) {
      showToast('Please provide your full name.', 'danger');
      return;
    }

    const parsedSkills = formState.skills
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    await updateUserProfile({
      fullName: formState.fullName.trim(),
      email: formState.email.trim() || user.email,
      companyEmail: formState.companyEmail.trim().toLowerCase(),
      phone: formState.phone.trim() || user.phone,
      dob: formState.dob,
      gender: formState.gender,
      bloodGroup: formState.bloodGroup,
      address: {
        street: formState.street.trim(),
        city: formState.city.trim(),
        state: formState.state.trim(),
        postalCode: formState.postalCode.trim(),
        country: formState.country.trim() || 'India'
      },
      emergencyContact: {
        name: formState.emgName.trim(),
        relation: formState.emgRelation.trim(),
        phone: formState.emgPhone.trim()
      },
      bio: formState.bio.trim(),
      skills: parsedSkills.length > 0 ? parsedSkills : user.skills
    });

    setModalOpen(false);
    showToast('Profile details updated successfully!', 'success');
  };

  const addr = user.address || {};
  const emg = user.emergencyContact || {};

  return (
    <div className="tab-content">
      <div
        className="page-header"
        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px' }}
      >
        <div>
          <div>My Personal Profile</div>
          <div style={{ fontSize: '14px', fontWeight: 'normal', color: '#e9e1ff', marginTop: '4px' }}>
            Manage your personal account, contact details, residential address, and profile photo
          </div>
        </div>
      </div>

      <div className="user-profile-container">
        <input
          type="file"
          ref={fileInputRef}
          accept="image/*"
          style={{ display: 'none' }}
          onChange={handlePhotoSelected}
        />

        {/* 1. Hero Profile Card */}
        <div className="prof-hero-card">
          <div className="prof-cover-banner">
            <div className="prof-cover-pattern"></div>
            <div className="prof-hero-body">
              <div className="prof-hero-left">
                <div className="prof-avatar-wrap">
                  {user.photo && !imgError ? (
                    <img
                      src={user.photo}
                      alt={user.fullName}
                      className="prof-avatar-img"
                      onError={() => setImgError(true)}
                    />
                  ) : (
                    <div className="prof-avatar-fallback">{getUserInitials(user.fullName)}</div>
                  )}
                  <button
                    type="button"
                    className="prof-avatar-change-btn"
                    title="Change Profile Photo"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    📷
                  </button>
                </div>

                <div className="prof-hero-info">
                  <div className="prof-user-name">
                    <span id="profUserName" style={{ color: '#ffffff' }}>
                      {user.fullName}
                    </span>
                    <span className="prof-verified-badge">✓ Verified Account</span>
                  </div>
                  <div className="prof-user-role">
                    {user.role || 'Employee'} • {user.department || 'Operations'}
                  </div>
                  <div className="prof-meta-chips">
                    <div className="prof-chip">🆔 {user.employeeId || 'EMP-USR-101'}</div>
                    <div className="prof-chip">📍 {user.location || 'Bengaluru, India'}</div>
                    <div className="prof-chip">📅 Joined {user.joinedDate || 'Jan 2023'}</div>
                    <div className="prof-chip active-chip">⚡ Active Account</div>
                  </div>
                </div>
              </div>

              <div className="prof-hero-actions">
                <button
                  type="button"
                  className="prof-btn prof-btn-banner-outline"
                  onClick={() => fileInputRef.current?.click()}
                >
                  📷 Change Photo
                </button>
                <button
                  type="button"
                  className="prof-btn prof-btn-banner-primary"
                  onClick={openEditModal}
                >
                  ✏️ Edit Profile
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* 2. Highlights Strip */}
        <div className="prof-highlights-grid">
          <div className="prof-hl-card">
            <div className="prof-hl-icon purple">📧</div>
            <div className="prof-hl-info">
              <div className="prof-hl-val">{user.email || 'N/A'}</div>
              <div className="prof-hl-lbl">Primary Work Email</div>
            </div>
          </div>

          <div className="prof-hl-card">
            <div className="prof-hl-icon green">📱</div>
            <div className="prof-hl-info">
              <div className="prof-hl-val">{user.phone || 'N/A'}</div>
              <div className="prof-hl-lbl">Mobile Number</div>
            </div>
          </div>

          <div className="prof-hl-card">
            <div className="prof-hl-icon blue">📍</div>
            <div className="prof-hl-info">
              <div className="prof-hl-val">{addr.city || user.location || 'N/A'}</div>
              <div className="prof-hl-lbl">Work Location / City</div>
            </div>
          </div>

          <div className="prof-hl-card">
            <div className="prof-hl-icon amber">🛡️</div>
            <div className="prof-hl-info">
              <div className="prof-hl-val">{user.status || 'Active'}</div>
              <div className="prof-hl-lbl">Employment Status</div>
            </div>
          </div>
        </div>

        {/* 3. Information Cards Grid */}
        <div className="prof-cards-grid">
          {/* Card A: Personal & Contact */}
          <div className="prof-info-card">
            <div className="prof-card-header">
              <div className="prof-card-title">
                <span className="icon">👤</span> Personal &amp; Contact Information
              </div>
              <button
                type="button"
                className="prof-btn prof-btn-outline"
                style={{ padding: '4px 10px', fontSize: '12.5px' }}
                onClick={openEditModal}
              >
                Edit
              </button>
            </div>
            <div className="prof-field-list">
              <div className="prof-field-row">
                <span className="prof-field-label">Full Name</span>
                <span className="prof-field-value">{user.fullName || 'N/A'}</span>
              </div>
              <div className="prof-field-row">
                <span className="prof-field-label">Email Address</span>
                <span className="prof-field-value">{user.email || 'N/A'}</span>
              </div>
              <div className="prof-field-row">
                <span className="prof-field-label">Your Company Email</span>
                <span className="prof-field-value">{user.companyEmail || 'Not linked'}</span>
              </div>
              <div className="prof-field-row">
                <span className="prof-field-label">Mobile Number</span>
                <span className="prof-field-value">{user.phone || 'N/A'}</span>
              </div>
              <div className="prof-field-row">
                <span className="prof-field-label">Date of Birth</span>
                <span className="prof-field-value">{user.dob || 'N/A'}</span>
              </div>
              <div className="prof-field-row">
                <span className="prof-field-label">Gender</span>
                <span className="prof-field-value">{user.gender || 'N/A'}</span>
              </div>
              <div className="prof-field-row">
                <span className="prof-field-label">Blood Group</span>
                <span className="prof-field-value">{user.bloodGroup || 'N/A'}</span>
              </div>
            </div>
          </div>

          {/* Card B: Residential Address */}
          <div className="prof-info-card">
            <div className="prof-card-header">
              <div className="prof-card-title">
                <span className="icon">🏠</span> Residential Address
              </div>
              <button
                type="button"
                className="prof-btn prof-btn-outline"
                style={{ padding: '4px 10px', fontSize: '12.5px' }}
                onClick={openEditModal}
              >
                Edit
              </button>
            </div>

            <div className="prof-address-box">
              <div className="prof-address-line">{addr.street || 'Not specified'}</div>
              <div className="prof-address-sub">
                {`${addr.city || ''}${addr.state ? ', ' + addr.state : ''}${
                  addr.postalCode ? ' - ' + addr.postalCode : ''
                }`}
              </div>
              <div className="prof-address-sub">{addr.country || 'India'}</div>
            </div>

            <div style={{ marginTop: '18px' }}>
              <div
                style={{
                  fontSize: '13.5px',
                  fontWeight: 700,
                  color: '#475569',
                  marginBottom: '10px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                🚨 Emergency Contact
              </div>
              <div className="prof-field-list">
                <div className="prof-field-row">
                  <span className="prof-field-label">Contact Person</span>
                  <span className="prof-field-value">{emg.name || 'Not specified'}</span>
                </div>
                <div className="prof-field-row">
                  <span className="prof-field-label">Relationship</span>
                  <span className="prof-field-value">{emg.relation || 'Not specified'}</span>
                </div>
                <div className="prof-field-row">
                  <span className="prof-field-label">Emergency Phone</span>
                  <span className="prof-field-value">{emg.phone || 'Not specified'}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Card C: Employment & Organization */}
          <div className="prof-info-card">
            <div className="prof-card-header">
              <div className="prof-card-title">
                <span className="icon">💼</span> Employment &amp; Work Information
              </div>
            </div>
            <div className="prof-field-list">
              <div className="prof-field-row">
                <span className="prof-field-label">Employee ID Code</span>
                <span className="prof-field-value">{user.employeeId || 'EMP-USR-101'}</span>
              </div>
              <div className="prof-field-row">
                <span className="prof-field-label">Job Title / Role</span>
                <span className="prof-field-value">{user.role || 'N/A'}</span>
              </div>
              <div className="prof-field-row">
                <span className="prof-field-label">Department</span>
                <span className="prof-field-value">{user.department || 'N/A'}</span>
              </div>
              <div className="prof-field-row">
                <span className="prof-field-label">Work Office Location</span>
                <span className="prof-field-value">{user.location || 'N/A'}</span>
              </div>
              <div className="prof-field-row">
                <span className="prof-field-label">Date of Joining</span>
                <span className="prof-field-value">{user.joinedDate || 'N/A'}</span>
              </div>
              <div className="prof-field-row">
                <span className="prof-field-label">Employment Type</span>
                <span className="prof-field-value">{user.employmentType || 'Full-Time (Permanent)'}</span>
              </div>
            </div>
          </div>

          {/* Card D: About Me & Skills */}
          <div className="prof-info-card">
            <div className="prof-card-header">
              <div className="prof-card-title">
                <span className="icon">📝</span> About &amp; Professional Summary
              </div>
              <button
                type="button"
                className="prof-btn prof-btn-outline"
                style={{ padding: '4px 10px', fontSize: '12.5px' }}
                onClick={openEditModal}
              >
                Edit
              </button>
            </div>

            <p className="prof-bio-text">{user.bio || 'No professional summary added yet.'}</p>

            <div style={{ marginTop: '16px' }}>
              <div
                style={{
                  fontSize: '13px',
                  fontWeight: 700,
                  color: '#64748b',
                  textTransform: 'uppercase',
                  letterSpacing: '0.5px',
                  marginBottom: '8px'
                }}
              >
                Key Skills &amp; Competencies
              </div>
              <div className="prof-skills-tags">
                {(user.skills || []).length === 0 ? (
                  <span style={{ color: '#94a3b8', fontSize: '13px' }}>No skills added yet.</span>
                ) : (
                  user.skills.map((skill, i) => (
                    <span key={i} className="prof-skill-tag">
                      {skill}
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Edit Personal Profile Modal */}
      {modalOpen && (
        <div
          className="modal-overlay active"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <div className="modal-card" style={{ maxWidth: '680px' }}>
            <div className="modal-header">
              <div>
                <h3 style={{ marginBottom: '2px' }}>Edit Personal Profile</h3>
                <span style={{ fontSize: '12.5px', color: '#64748b' }}>
                  Update your personal details, contact info, and profile photo
                </span>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setModalOpen(false)}
                title="Close"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleFormSubmit} noValidate>
              <div className="modal-body">
                <div className="prof-modal-avatar-preview">
                  <img
                    src={user.photo || '/img/TSlogo.png'}
                    alt="Avatar Thumbnail"
                    className="prof-modal-avatar-thumb"
                  />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: '#1e293b', marginBottom: '2px' }}>
                      Profile Photo
                    </div>
                    <div style={{ fontSize: '12.5px', color: '#64748b' }}>
                      Upload a personal photo (JPG, PNG, WebP) up to 4MB.
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      className="prof-btn prof-btn-outline"
                      style={{ padding: '6px 12px', fontSize: '13px' }}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      Upload
                    </button>
                    <button
                      type="button"
                      className="prof-btn prof-btn-outline"
                      style={{ padding: '6px 12px', fontSize: '13px' }}
                      onClick={handleRemovePhoto}
                    >
                      Remove
                    </button>
                  </div>
                </div>

                <div className="prof-modal-grid">
                  <div className="prof-modal-section-title">👤 Personal Details</div>

                  <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label>Full Name *</label>
                    <input
                      type="text"
                      value={formState.fullName}
                      onChange={(e) => setFormState((p) => ({ ...p, fullName: e.target.value }))}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>Email Address *</label>
                    <input
                      type="email"
                      value={formState.email}
                      onChange={(e) => setFormState((p) => ({ ...p, email: e.target.value }))}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>Your Company Email</label>
                    <input
                      type="email"
                      value={formState.companyEmail}
                      onChange={(e) => setFormState((p) => ({ ...p, companyEmail: e.target.value }))}
                      placeholder="company@example.com"
                    />
                  </div>

                  <div className="form-group">
                    <label>Mobile Number *</label>
                    <input
                      type="tel"
                      value={formState.phone}
                      onChange={(e) => setFormState((p) => ({ ...p, phone: e.target.value }))}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>Date of Birth</label>
                    <input
                      type="date"
                      value={formState.dob}
                      onChange={(e) => setFormState((p) => ({ ...p, dob: e.target.value }))}
                    />
                  </div>

                  <div className="form-group">
                    <label>Gender</label>
                    <select
                      value={formState.gender}
                      onChange={(e) => setFormState((p) => ({ ...p, gender: e.target.value }))}
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Non-Binary">Non-Binary</option>
                      <option value="Prefer not to say">Prefer not to say</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label>Blood Group</label>
                    <select
                      value={formState.bloodGroup}
                      onChange={(e) => setFormState((p) => ({ ...p, bloodGroup: e.target.value }))}
                    >
                      {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((bg) => (
                        <option key={bg} value={bg}>
                          {bg}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="prof-modal-section-title">🏠 Residential Address</div>

                  <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label>Street Address / House No.</label>
                    <input
                      type="text"
                      value={formState.street}
                      onChange={(e) => setFormState((p) => ({ ...p, street: e.target.value }))}
                    />
                  </div>

                  <div className="form-group">
                    <label>City</label>
                    <input
                      type="text"
                      value={formState.city}
                      onChange={(e) => setFormState((p) => ({ ...p, city: e.target.value }))}
                    />
                  </div>

                  <div className="form-group">
                    <label>State / Province</label>
                    <input
                      type="text"
                      value={formState.state}
                      onChange={(e) => setFormState((p) => ({ ...p, state: e.target.value }))}
                    />
                  </div>

                  <div className="form-group">
                    <label>Postal / ZIP Code</label>
                    <input
                      type="text"
                      value={formState.postalCode}
                      onChange={(e) => setFormState((p) => ({ ...p, postalCode: e.target.value }))}
                    />
                  </div>

                  <div className="form-group">
                    <label>Country</label>
                    <input
                      type="text"
                      value={formState.country}
                      onChange={(e) => setFormState((p) => ({ ...p, country: e.target.value }))}
                    />
                  </div>

                  <div className="prof-modal-section-title">🚨 Emergency Contact</div>

                  <div className="form-group">
                    <label>Contact Name</label>
                    <input
                      type="text"
                      value={formState.emgName}
                      onChange={(e) => setFormState((p) => ({ ...p, emgName: e.target.value }))}
                    />
                  </div>

                  <div className="form-group">
                    <label>Relationship</label>
                    <input
                      type="text"
                      value={formState.emgRelation}
                      onChange={(e) => setFormState((p) => ({ ...p, emgRelation: e.target.value }))}
                    />
                  </div>

                  <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label>Emergency Phone Number</label>
                    <input
                      type="tel"
                      value={formState.emgPhone}
                      onChange={(e) => setFormState((p) => ({ ...p, emgPhone: e.target.value }))}
                    />
                  </div>

                  <div className="prof-modal-section-title">📝 Bio &amp; Professional Skills</div>

                  <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label>About Me / Professional Bio</label>
                    <textarea
                      rows="3"
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        border: '1.5px solid #ddd',
                        borderRadius: '8px',
                        fontSize: '14px',
                        fontFamily: 'inherit',
                        resize: 'vertical'
                      }}
                      value={formState.bio}
                      onChange={(e) => setFormState((p) => ({ ...p, bio: e.target.value }))}
                    />
                  </div>

                  <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label>Key Skills (comma separated)</label>
                    <input
                      type="text"
                      value={formState.skills}
                      onChange={(e) => setFormState((p) => ({ ...p, skills: e.target.value }))}
                    />
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
                  ← Back to Profile
                </button>
                <button type="submit" className="prof-btn prof-btn-primary">
                  Save Profile Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
