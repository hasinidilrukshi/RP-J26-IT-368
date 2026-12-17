import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import Icon from '../components/Icon';
import { Avatar } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import api, { toFormData } from '../api/client';
import bg from '../assets/img/login-bg.jpg';
import mobileSyncArt from '../assets/img/mobile-sync.jpg';

export default function Profile() {
  const { admin, setAdmin } = useAuth();
  const { connected, liveClients, threats, hotels } = useData();
  const [name, setName] = useState(admin?.name || '');
  const [email, setEmail] = useState(admin?.email || '');
  const [phone, setPhone] = useState(admin?.phone || '');
  const [bio, setBio] = useState(admin?.bio || '');
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);

  // Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [updatingPass, setUpdatingPass] = useState(false);

  const fileInputRef = useRef();

  const handleAvatarSelect = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setAvatarFile(file);
      setAvatarPreview(URL.createObjectURL(file));
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!name.trim()) return toast.error('Name cannot be empty');
    if (!email.trim()) return toast.error('Email cannot be empty');

    setSavingProfile(true);
    try {
      const payload = { name: name.trim(), email: email.trim(), phone: phone.trim(), bio: bio.trim() };
      const body = toFormData(payload, { avatar: avatarFile });
      const { data } = await api.put('/auth/me', body);
      setAdmin(data);
      setAvatarFile(null);
      toast.success('Profile details saved to database');
    } catch (err) {
      toast.error(err.message || 'Failed to update profile');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      return toast.error('New password must be at least 6 characters');
    }
    if (newPassword !== confirmPassword) {
      return toast.error('Passwords do not match');
    }

    setUpdatingPass(true);
    try {
      await api.put('/auth/password', { currentPassword, newPassword });
      toast.success('Password changed successfully');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      toast.error(err.message || 'Failed to update password');
    } finally {
      setUpdatingPass(false);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Administrator Profile</h1>
          <p>Manage your account settings, credentials, and notification preferences.</p>
        </div>
      </div>

      <div className="profile-hero">
        <div className="profile-hero__cover" style={{ backgroundImage: `url(${bg})` }} />
        <div className="profile-hero__row">
          <div className="avatar-edit">
            <Avatar src={avatarPreview || admin?.avatar} name={name || admin?.name} size={96} />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Change photo"
              id="profile-avatar-btn"
            >
              <Icon name="camera" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              hidden
              onChange={handleAvatarSelect}
            />
          </div>

          <div className="profile-hero__info">
            <h2>{admin?.name}</h2>
            <p>
              <span>{admin?.email}</span>
              <span>•</span>
              <span style={{ textTransform: 'capitalize', fontWeight: 600, color: 'var(--green-700)' }}>
                {admin?.role}
              </span>
            </p>
          </div>
        </div>
      </div>

      <div className="profile-grid">
        <div className="card">
          <div className="card__head">
            <h3>Account Details</h3>
          </div>

          <form onSubmit={handleSaveProfile}>
            <div className="field">
              <label htmlFor="prof-name">Full Name</label>
              <input
                id="prof-name"
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="grid-2">
              <div className="field">
                <label htmlFor="prof-email">Email Address</label>
                <input
                  id="prof-email"
                  type="email"
                  className="input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="prof-phone">Phone Number</label>
                <input
                  id="prof-phone"
                  className="input"
                  placeholder="+94 ..."
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="prof-bio">Bio / Title</label>
              <textarea
                id="prof-bio"
                className="textarea"
                placeholder="Senior Tourism Safety Officer, Travel Buddy Operations..."
                value={bio}
                onChange={(e) => setBio(e.target.value)}
              />
            </div>

            <button
              type="submit"
              className="btn btn--green"
              disabled={savingProfile}
              id="profile-save-btn"
              style={{ marginTop: 10 }}
            >
              {savingProfile ? <span className="spinner" /> : 'Save Changes'}
            </button>
          </form>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <div className="card__head">
              <h3>Security &amp; Password</h3>
            </div>
            <form onSubmit={handleUpdatePassword}>
              <div className="field">
                <label htmlFor="pass-current">Current Password</label>
                <input
                  id="pass-current"
                  type="password"
                  className="input"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="pass-new">New Password (min 6 characters)</label>
                <input
                  id="pass-new"
                  type="password"
                  className="input"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="pass-confirm">Confirm New Password</label>
                <input
                  id="pass-confirm"
                  type="password"
                  className="input"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>

              <button
                type="submit"
                className="btn btn--ghost"
                disabled={updatingPass}
                id="password-save-btn"
                style={{ marginTop: 8 }}
              >
                {updatingPass ? <span className="spinner" /> : 'Update Password'}
              </button>
            </form>
          </div>

          <div className="card sync-card">
            <div className="sync-card__media">
              <img src={mobileSyncArt} alt="Real-time sync between Travel Buddy Admin and Mobile App" />
              <span className={`sync-pill ${connected ? 'is-live' : ''}`}>
                <span className="sync-pill__dot" />
                {connected ? 'Live Sync Active' : 'Realtime Ready'}
              </span>
            </div>
            <div className="sync-card__body">
              <div className="sync-card__title">
                <h3>Real-Time Mobile App Sync</h3>
                <span className="sync-card__tag">Instant Push</span>
              </div>
              <p>Threat alerts and curated stays publish live to the Travel Buddy mobile app.</p>
              <div className="sync-card__stats">
                <div>
                  <b>{threats.length}</b>
                  <small>Synced Alerts</small>
                </div>
                <div>
                  <b>{hotels.length}</b>
                  <small>Synced Stays</small>
                </div>
                <div>
                  <b>{connected ? Math.max(liveClients, 1) : 0}</b>
                  <small>Live Sessions</small>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
