import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import Icon from '../components/Icon';
import { Avatar, ConfirmDialog, Empty } from '../components/ui';
import api, { tokenStore } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { INITIAL_DEMO_MOBILE_USERS } from '../mockData';

const formatDate = (value) => {
  if (!value) return 'Never';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};

const formatRelative = (value) => {
  if (!value) return 'Never';
  const diff = Date.now() - new Date(value).getTime();
  if (diff < 60_000) return 'Just now';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  return formatDate(value);
};

const generateStrongPassword = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#$!';
  let out = 'TB';
  for (let i = 0; i < 8; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
};

export default function MobileUsers() {
  const { isSuperAdmin, can } = useAuth();
  const canEdit = isSuperAdmin || can('users', 'edit');

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Disable username modal
  const [disableTarget, setDisableTarget] = useState(null);
  const [disableReason, setDisableReason] = useState('');
  const [togglingId, setTogglingId] = useState(null);

  // Reset password modal
  const [resetTarget, setResetTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(true);
  const [mustChange, setMustChange] = useState(true);
  const [resetting, setResetting] = useState(false);

  // Delete confirmation
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const isDemoItem = (id) => tokenStore.get() === 'demo_jwt_token' || String(id).startsWith('muser_demo_');

  const fetchMobileUsers = useCallback(async () => {
    setLoading(true);
    if (tokenStore.get() === 'demo_jwt_token') {
      setUsers(INITIAL_DEMO_MOBILE_USERS);
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get('/mobile-users');
      const list = Array.isArray(data) ? data : data.items || [];
      setUsers(list);
    } catch {
      setUsers(INITIAL_DEMO_MOBILE_USERS);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMobileUsers();
  }, [fetchMobileUsers]);

  const stats = useMemo(() => {
    const active = users.filter((u) => u.status !== 'disabled').length;
    const disabled = users.filter((u) => u.status === 'disabled').length;
    const resetPending = users.filter((u) => u.mustChangePassword).length;
    return { total: users.length, active, disabled, resetPending };
  }, [users]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return users.filter((u) => {
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (!term) return true;
      return (
        u.username?.toLowerCase().includes(term) ||
        u.fullName?.toLowerCase().includes(term) ||
        u.email?.toLowerCase().includes(term) ||
        u.phone?.toLowerCase().includes(term) ||
        u.country?.toLowerCase().includes(term)
      );
    });
  }, [users, q, statusFilter]);

  const handleEnableUser = async (user) => {
    if (!canEdit) return toast.error('Permission denied');
    setTogglingId(user._id);
    if (isDemoItem(user._id)) {
      setUsers((prev) =>
        prev.map((u) =>
          u._id === user._id ? { ...u, status: 'active', disabledReason: '', disabledAt: null } : u
        )
      );
      toast.success(`@${user.username} re-enabled`);
      setTogglingId(null);
      return;
    }
    try {
      const { data } = await api.patch(`/mobile-users/${user._id}/status`, { status: 'active' });
      setUsers((prev) => prev.map((u) => (u._id === user._id ? data : u)));
      toast.success(`@${user.username} re-enabled`);
    } catch (err) {
      toast.error(err.message || 'Failed to enable user');
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDisable = async (e) => {
    e.preventDefault();
    if (!disableTarget) return;
    setTogglingId(disableTarget._id);
    const reason = disableReason.trim();

    if (isDemoItem(disableTarget._id)) {
      setUsers((prev) =>
        prev.map((u) =>
          u._id === disableTarget._id
            ? { ...u, status: 'disabled', disabledReason: reason, disabledAt: new Date().toISOString() }
            : u
        )
      );
      toast.success(`@${disableTarget.username} has been disabled`);
      setDisableTarget(null);
      setDisableReason('');
      setTogglingId(null);
      return;
    }

    try {
      const { data } = await api.patch(`/mobile-users/${disableTarget._id}/status`, {
        status: 'disabled',
        reason,
      });
      setUsers((prev) => prev.map((u) => (u._id === disableTarget._id ? data : u)));
      toast.success(`@${disableTarget.username} has been disabled`);
      setDisableTarget(null);
      setDisableReason('');
    } catch (err) {
      toast.error(err.message || 'Failed to disable username');
    } finally {
      setTogglingId(null);
    }
  };

  const openResetModal = (user) => {
    if (!canEdit) return toast.error('Permission denied');
    setResetTarget(user);
    setNewPassword(generateStrongPassword());
    setShowPassword(true);
    setMustChange(true);
  };

  const handleCopyPassword = async () => {
    if (!newPassword) return;
    try {
      await navigator.clipboard.writeText(newPassword);
      toast.success('Temporary password copied');
    } catch {
      toast.error('Could not copy to clipboard');
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!resetTarget) return;
    if (newPassword.trim().length < 6) {
      return toast.error('Password must be at least 6 characters');
    }

    setResetting(true);
    if (isDemoItem(resetTarget._id)) {
      setUsers((prev) =>
        prev.map((u) =>
          u._id === resetTarget._id
            ? { ...u, passwordResetAt: new Date().toISOString(), mustChangePassword: mustChange }
            : u
        )
      );
      toast.success(`Password reset for @${resetTarget.username}`);
      setResetTarget(null);
      setNewPassword('');
      setResetting(false);
      return;
    }

    try {
      const { data } = await api.post(`/mobile-users/${resetTarget._id}/reset-password`, {
        newPassword: newPassword.trim(),
        mustChangePassword: mustChange,
      });
      setUsers((prev) => prev.map((u) => (u._id === resetTarget._id ? data.user : u)));
      toast.success(data.message || `Password reset for @${resetTarget.username}`);
      setResetTarget(null);
      setNewPassword('');
    } catch (err) {
      toast.error(err.message || 'Failed to reset password');
    } finally {
      setResetting(false);
    }
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    if (isDemoItem(toDelete._id)) {
      setUsers((prev) => prev.filter((u) => u._id !== toDelete._id));
      toast.success(`Deleted @${toDelete.username}`);
      setToDelete(null);
      setDeleting(false);
      return;
    }
    try {
      await api.delete(`/mobile-users/${toDelete._id}`);
      setUsers((prev) => prev.filter((u) => u._id !== toDelete._id));
      toast.success(`Deleted @${toDelete.username}`);
      setToDelete(null);
    } catch (err) {
      toast.error(err.message || 'Failed to delete user');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Mobile App Users</h1>
          <p>View registered Travel Buddy mobile accounts, disable usernames, and reset passwords.</p>
        </div>
        <button className="btn btn--ghost" onClick={fetchMobileUsers} disabled={loading} id="musers-refresh-btn">
          <Icon name="refresh" size={16} />
          Refresh
        </button>
      </div>

      <div className="musers-kpis">
        <div className="card musers-kpi">
          <span className="musers-kpi__ico musers-kpi__ico--green">
            <Icon name="phoneApp" size={18} />
          </span>
          <div>
            <b>{stats.total}</b>
            <small>Total Mobile Users</small>
          </div>
        </div>
        <div className="card musers-kpi">
          <span className="musers-kpi__ico musers-kpi__ico--teal">
            <Icon name="check" size={18} />
          </span>
          <div>
            <b>{stats.active}</b>
            <small>Active Accounts</small>
          </div>
        </div>
        <div className="card musers-kpi">
          <span className="musers-kpi__ico musers-kpi__ico--red">
            <Icon name="shield" size={18} />
          </span>
          <div>
            <b>{stats.disabled}</b>
            <small>Disabled Usernames</small>
          </div>
        </div>
        <div className="card musers-kpi">
          <span className="musers-kpi__ico musers-kpi__ico--amber">
            <Icon name="lock" size={18} />
          </span>
          <div>
            <b>{stats.resetPending}</b>
            <small>Password Reset Pending</small>
          </div>
        </div>
      </div>

      <div className="card musers-toolbar">
        <div className="input-icon musers-search">
          <Icon name="search" size={16} />
          <input
            className="input"
            placeholder="Search by @username, name, email, phone, or country..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            id="musers-search"
          />
        </div>
        <div className="musers-filters">
          {[
            { id: 'all', label: `All (${stats.total})` },
            { id: 'active', label: `Active (${stats.active})` },
            { id: 'disabled', label: `Disabled (${stats.disabled})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`musers-filter ${statusFilter === tab.id ? 'is-active' : ''}`}
              onClick={() => setStatusFilter(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="card musers-table-card">
        {loading ? (
          <div style={{ padding: 48, display: 'grid', placeItems: 'center' }}>
            <div className="spinner" />
          </div>
        ) : filtered.length === 0 ? (
          <Empty
            icon="phoneApp"
            title="No mobile users found"
            text={q || statusFilter !== 'all' ? 'Try adjusting your search or status filter.' : 'Registered mobile app users from MongoDB will appear here.'}
          />
        ) : (
          <div className="musers-table-wrap">
            <table className="musers-table">
              <thead>
                <tr>
                  <th>User &amp; Username</th>
                  <th>Contact</th>
                  <th>Location &amp; Device</th>
                  <th>Status</th>
                  <th>Last Login</th>
                  {canEdit && <th style={{ textAlign: 'right' }}>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {filtered.map((u) => {
                  const isDisabled = u.status === 'disabled';
                  return (
                    <tr key={u._id} className={isDisabled ? 'is-disabled' : ''}>
                      <td>
                        <div className="musers-user">
                          <Avatar src={u.avatar} name={u.fullName} size={40} />
                          <div>
                            <div className="musers-user__name">{u.fullName}</div>
                            <span className={`musers-handle ${isDisabled ? 'is-disabled' : ''}`}>@{u.username}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="musers-contact">
                          <span>{u.email}</span>
                          <small>{u.phone || 'No phone'}</small>
                        </div>
                      </td>
                      <td>
                        <div className="musers-contact">
                          <span>{u.country || '—'}</span>
                          <small>{u.device || 'Android'}</small>
                        </div>
                      </td>
                      <td>
                        <div className="musers-status-col">
                          <span className={`musers-badge ${isDisabled ? 'musers-badge--red' : 'musers-badge--green'}`}>
                            <span className="musers-badge__dot" />
                            {isDisabled ? 'Disabled' : 'Active'}
                          </span>
                          {isDisabled && u.disabledReason && (
                            <small className="musers-reason" title={u.disabledReason}>
                              {u.disabledReason}
                            </small>
                          )}
                          {u.mustChangePassword && (
                            <span className="musers-badge musers-badge--amber">PW Reset Pending</span>
                          )}
                        </div>
                      </td>
                      <td>
                        <div className="musers-contact">
                          <span>{formatRelative(u.lastLogin)}</span>
                          <small>Joined {formatDate(u.createdAt)}</small>
                        </div>
                      </td>
                      {canEdit && (
                        <td>
                          <div className="musers-actions">
                            {isDisabled ? (
                              <button
                                type="button"
                                className="btn btn--sm musers-btn-enable"
                                disabled={togglingId === u._id}
                                onClick={() => handleEnableUser(u)}
                              >
                                Enable
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="btn btn--sm musers-btn-disable"
                                disabled={togglingId === u._id}
                                onClick={() => {
                                  setDisableTarget(u);
                                  setDisableReason('');
                                }}
                              >
                                Disable
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn--ghost btn--sm"
                              onClick={() => openResetModal(u)}
                              title="Reset password"
                            >
                              <Icon name="lock" size={14} />
                              Reset PW
                            </button>
                            <button
                              type="button"
                              className="icon-btn"
                              style={{ color: 'var(--red-500)' }}
                              onClick={() => setToDelete(u)}
                              title="Delete account"
                              aria-label={`Delete ${u.username}`}
                            >
                              <Icon name="trash" size={16} />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Disable Username Modal */}
      {disableTarget && (
        <div className="modal-overlay dialog-wrap" onMouseDown={(e) => e.target === e.currentTarget && setDisableTarget(null)}>
          <div className="dialog musers-modal" role="dialog" aria-modal="true">
            <div className="musers-modal__head">
              <h3>Disable Username</h3>
              <button type="button" className="icon-btn" onClick={() => setDisableTarget(null)}>
                <Icon name="close" size={18} />
              </button>
            </div>
            <form onSubmit={handleConfirmDisable}>
              <p className="musers-modal__desc">
                Disabling <b>@{disableTarget.username}</b> ({disableTarget.fullName}) will immediately block them from
                signing in to the Travel Buddy mobile app.
              </p>
              <div className="field">
                <label htmlFor="disable-reason">Reason (optional)</label>
                <input
                  id="disable-reason"
                  className="input"
                  placeholder="e.g., Suspicious activity, duplicate account..."
                  value={disableReason}
                  onChange={(e) => setDisableReason(e.target.value)}
                  autoFocus
                />
              </div>
              <div className="musers-modal__foot">
                <button type="button" className="btn btn--ghost" onClick={() => setDisableTarget(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn--danger" disabled={togglingId === disableTarget._id}>
                  {togglingId === disableTarget._id ? <span className="spinner" /> : 'Disable Username'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetTarget && (
        <div className="modal-overlay dialog-wrap" onMouseDown={(e) => e.target === e.currentTarget && setResetTarget(null)}>
          <div className="dialog musers-modal" role="dialog" aria-modal="true">
            <div className="musers-modal__head">
              <h3>Reset Mobile Password</h3>
              <button type="button" className="icon-btn" onClick={() => setResetTarget(null)}>
                <Icon name="close" size={18} />
              </button>
            </div>
            <form onSubmit={handleResetPassword}>
              <p className="musers-modal__desc">
                Set a new temporary password for <b>@{resetTarget.username}</b> ({resetTarget.email}).
              </p>

              <div className="field">
                <label htmlFor="reset-pw-input">New Password (min 6 characters)</label>
                <div className="input-icon">
                  <Icon name="lock" />
                  <input
                    id="reset-pw-input"
                    className="input"
                    type={showPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    minLength={6}
                  />
                  <button
                    type="button"
                    className="icon-btn reveal"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    <Icon name={showPassword ? 'eyeOff' : 'eye'} size={17} />
                  </button>
                </div>
                <div className="musers-pw-helpers">
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => setNewPassword(generateStrongPassword())}
                  >
                    Generate Strong Password
                  </button>
                  <button type="button" className="btn btn--ghost btn--sm" onClick={handleCopyPassword}>
                    Copy Password
                  </button>
                </div>
              </div>

              <label className="musers-check">
                <input
                  type="checkbox"
                  checked={mustChange}
                  onChange={(e) => setMustChange(e.target.checked)}
                />
                <span>Require user to change password on next mobile login</span>
              </label>

              <div className="musers-modal__foot">
                <button type="button" className="btn btn--ghost" onClick={() => setResetTarget(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn--green" disabled={resetting}>
                  {resetting ? <span className="spinner" /> : 'Reset Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {toDelete && (
        <ConfirmDialog
          title="Delete Mobile User"
          text={`Permanently delete @${toDelete.username} (${toDelete.fullName}) from the database? This cannot be undone.`}
          confirmText="Delete Account"
          busy={deleting}
          onCancel={() => setToDelete(null)}
          onConfirm={handleDelete}
        />
      )}
    </>
  );
}
