import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../client/src/context/AuthContext';
import { useToast } from '../client/src/context/ToastContext';

function getUserInitials(name) {
  if (!name) return 'AD';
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
    companyName: '',
    phone: '',
    street: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'India',
    bio: ''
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
      companyName: user.companyName || '',
      phone: user.phone || '',
      street: user.address?.street || '',
      city: user.address?.city || '',
      state: user.address?.state || '',
      postalCode: user.address?.postalCode || '',
      country: user.address?.country || 'India',
      bio: user.bio || ''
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
      showToast('Admin profile photo updated!', 'success');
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

    await updateUserProfile({
      fullName: formState.fullName.trim(),
      email: formState.email.trim() || user.email,
      companyName: formState.companyName.trim() || user.companyName,
      phone: formState.phone.trim() || user.phone,
      address: {
        street: formState.street.trim(),
        city: formState.city.trim(),
        state: formState.state.trim(),
        postalCode: formState.postalCode.trim(),
        country: formState.country.trim() || 'India'
      },
      bio: formState.bio.trim()
    });

    setModalOpen(false);
    showToast('Admin profile updated successfully!', 'success');
  };

  const addr = user.address || {};

  return (
    <div className="tab-content">
      <div
        className="page-header"
        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px' }}
      >
        <div>
          <div>Admin &amp; Company Profile</div>
          <div style={{ fontSize: '14px', fontWeight: 'normal', color: '#e9e1ff', marginTop: '4px' }}>
            Manage your administrator account, company email, and organization contact details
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
                    <span style={{ color: '#ffffff' }}>{user.fullName}</span>
                    <span className="prof-verified-badge">🛡️ Company Admin</span>
                  </div>
                  <div className="prof-user-role">
                    {user.companyName || 'Organization Administrator'} • {user.department || 'Management'}
                  </div>
                  <div className="prof-meta-chips">
                    <div className="prof-chip">🆔 {user.employeeId || 'ADM-101'}</div>
                    <div className="prof-chip">📍 {user.location || 'India'}</div>
                    <div className="prof-chip active-chip">⚡ Admin Access</div>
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
                  ✏️ Edit Admin Profile
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="prof-highlights-grid">
          <div className="prof-hl-card">
            <div className="prof-hl-icon purple">📧</div>
            <div className="prof-hl-info">
              <div className="prof-hl-val">{user.companyEmail || user.email || 'N/A'}</div>
              <div className="prof-hl-lbl">Company Email (Share with Employees)</div>
            </div>
          </div>

          <div className="prof-hl-card">
            <div className="prof-hl-icon green">📱</div>
            <div className="prof-hl-info">
              <div className="prof-hl-val">{user.phone || 'N/A'}</div>
              <div className="prof-hl-lbl">Contact Number</div>
            </div>
          </div>

          <div className="prof-hl-card">
            <div className="prof-hl-icon blue">🏢</div>
            <div className="prof-hl-info">
              <div className="prof-hl-val">{user.companyName || 'Track-Staff'}</div>
              <div className="prof-hl-lbl">Company Name</div>
            </div>
          </div>

          <div className="prof-hl-card">
            <div className="prof-hl-icon amber">📍</div>
            <div className="prof-hl-info">
              <div className="prof-hl-val">{addr.city || user.location || 'N/A'}</div>
              <div className="prof-hl-lbl">Headquarters</div>
            </div>
          </div>
        </div>

        <div className="prof-cards-grid">
          <div className="prof-info-card">
            <div className="prof-card-header">
              <div className="prof-card-title">
                <span className="icon">🏢</span> Administrator &amp; Company Details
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
                <span className="prof-field-label">Admin Name</span>
                <span className="prof-field-value">{user.fullName || 'N/A'}</span>
              </div>
              <div className="prof-field-row">
                <span className="prof-field-label">Company Name</span>
                <span className="prof-field-value">{user.companyName || 'N/A'}</span>
              </div>
              <div className="prof-field-row">
                <span className="prof-field-label">Company Login Email</span>
                <span className="prof-field-value">{user.email || 'N/A'}</span>
              </div>
              <div className="prof-field-row">
                <span className="prof-field-label">Mobile / Phone</span>
                <span className="prof-field-value">{user.phone || 'N/A'}</span>
              </div>
            </div>
          </div>

          <div className="prof-info-card">
            <div className="prof-card-header">
              <div className="prof-card-title">
                <span className="icon">🏠</span> Company Office Address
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
          </div>
        </div>
      </div>

      {modalOpen && (
        <div
          className="modal-overlay active"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <div className="modal-card" style={{ maxWidth: '640px' }}>
            <div className="modal-header">
              <div>
                <h3 style={{ marginBottom: '2px' }}>Edit Admin Profile</h3>
                <span style={{ fontSize: '12.5px', color: '#64748b' }}>
                  Update administrator and company details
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
                      Admin Photo
                    </div>
                    <div style={{ fontSize: '12.5px', color: '#64748b' }}>
                      Upload a photo (JPG, PNG, WebP).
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
                  <div className="prof-modal-section-title">🏢 Company &amp; Admin Details</div>

                  <div className="form-group">
                    <label>Admin Name *</label>
                    <input
                      type="text"
                      value={formState.fullName}
                      onChange={(e) => setFormState((p) => ({ ...p, fullName: e.target.value }))}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>Company Name</label>
                    <input
                      type="text"
                      value={formState.companyName}
                      onChange={(e) => setFormState((p) => ({ ...p, companyName: e.target.value }))}
                    />
                  </div>

                  <div className="form-group">
                    <label>Admin Email *</label>
                    <input
                      type="email"
                      value={formState.email}
                      onChange={(e) => setFormState((p) => ({ ...p, email: e.target.value }))}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>Contact Phone</label>
                    <input
                      type="tel"
                      value={formState.phone}
                      onChange={(e) => setFormState((p) => ({ ...p, phone: e.target.value }))}
                    />
                  </div>

                  <div className="prof-modal-section-title">🏠 Office Address</div>

                  <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label>Street Address</label>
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
                    <label>State</label>
                    <input
                      type="text"
                      value={formState.state}
                      onChange={(e) => setFormState((p) => ({ ...p, state: e.target.value }))}
                    />
                  </div>

                  <div className="form-group">
                    <label>Postal Code</label>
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
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="prof-btn prof-btn-primary">
                  Save Admin Profile
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
