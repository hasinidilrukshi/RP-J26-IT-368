import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import Icon from '../components/Icon';
import { Avatar, ConfirmDialog, Empty } from '../components/ui';
import UserForm from './UserForm';
import api, { tokenStore } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { INITIAL_DEMO_USERS } from '../mockData';

const SECTION_CONFIG = [
  { key: 'threats', label: 'Threats', icon: 'alert' },
  { key: 'hotels', label: 'Hotels', icon: 'hotel' },
  { key: 'liveMap', label: 'Live Map', icon: 'map' },
  { key: 'stats', label: 'Analytics', icon: 'layout' },
  { key: 'users', label: 'Users', icon: 'users' },
];

export default function Users() {
  const { admin: currentAdmin, isSuperAdmin, can } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Drawer / Form state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);

  // Confirm delete dialog
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const canEditUsers = isSuperAdmin || can('users', 'edit');

  useEffect(() => {
    let mounted = true;
    const fetchUsers = async () => {
      setLoading(true);
      if (tokenStore.get() === 'demo_jwt_token') {
        if (mounted) {
          setUsers(INITIAL_DEMO_USERS);
          setLoading(false);
        }
        return;
      }
      try {
        const { data } = await api.get('/users');
        const list = Array.isArray(data) ? data : data.items || data.users || [];
        if (mounted) setUsers(list);
      } catch {
        // Fallback to initial demo users only if API is unreachable
        if (mounted) setUsers(INITIAL_DEMO_USERS);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    fetchUsers();
    return () => {
      mounted = false;
    };
  }, []);

  const openNew = () => {
    if (!canEditUsers) {
      return toast.error('Only Super Admins or authorized managers can add users');
    }
    setEditingUser(null);
    setDrawerOpen(true);
  };

  const openEdit = (u) => {
    if (!canEditUsers) {
      return toast.error('Only Super Admins or authorized managers can edit permissions');
    }
    setEditingUser(u);
    setDrawerOpen(true);
  };

  const closeDrawer = () => {
    setDrawerOpen(false);
    setEditingUser(null);
  };

  const handleSaved = (saved) => {
    setUsers((prev) => {
      const idx = prev.findIndex((u) => u._id === saved._id);
      if (idx !== -1) {
        const updated = [...prev];
        updated[idx] = saved;
        return updated;
      }
      return [saved, ...prev];
    });
    closeDrawer();
  };

  const toggleStatus = async (user) => {
    if (!canEditUsers) return toast.error('Permission denied');
    if (user._id === currentAdmin?._id) {
      return toast.error('You cannot deactivate your own active account');
    }
    const newStatus = user.status === 'active' ? 'inactive' : 'active';
    if (tokenStore.get() === 'demo_jwt_token' || String(user._id).startsWith('user_demo_') || String(user._id).startsWith('admin_demo_')) {
      setUsers((prev) =>
        prev.map((u) => (u._id === user._id ? { ...u, status: newStatus } : u))
      );
      toast.success(`User marked as ${newStatus}`);
      return;
    }
    try {
      await api.patch(`/users/${user._id}/status`, { status: newStatus });
      setUsers((prev) =>
        prev.map((u) => (u._id === user._id ? { ...u, status: newStatus } : u))
      );
      toast.success(`User marked as ${newStatus}`);
    } catch (err) {
      toast.error(err.message || 'Failed to update status');
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    if (toDelete._id === currentAdmin?._id) {
      toast.error('You cannot delete your own account');
      setToDelete(null);
      return;
    }
    setDeleting(true);
    if (tokenStore.get() === 'demo_jwt_token' || String(toDelete._id).startsWith('user_demo_') || String(toDelete._id).startsWith('admin_demo_')) {
      setUsers((prev) => prev.filter((u) => u._id !== toDelete._id));
      toast.success('User removed successfully');
      setToDelete(null);
      setDeleting(false);
      return;
    }
    try {
      await api.delete(`/users/${toDelete._id}`);
      setUsers((prev) => prev.filter((u) => u._id !== toDelete._id));
      toast.success('User removed successfully');
      setToDelete(null);
    } catch (err) {
      toast.error(err.message || 'Failed to remove user');
    } finally {
      setDeleting(false);
    }
  };

  const counts = useMemo(() => {
    const total = users.length;
    const superCount = users.filter((u) => u.role === 'superadmin').length;
    const activeCount = users.filter((u) => u.status === 'active').length;
    const adminCount = total - superCount;
    return { total, superCount, activeCount, adminCount };
  }, [users]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (!query) return true;
      const haystack = `${u.name} ${u.email} ${u.phone || ''} ${u.bio || ''}`.toLowerCase();
      return haystack.includes(query);
    });
  }, [users, q, roleFilter, statusFilter]);

  const renderPermissionBadge = (user, secKey) => {
    if (user.role === 'superadmin') {
      return (
        <span
          className="chip"
          style={{
            background: 'var(--green-100)',
            color: 'var(--green-700)',
            fontWeight: 700,
            fontSize: '11px',
            padding: '2px 8px',
          }}
          title="Super Admin: Full View & Edit access"
        >
          Full Access
        </span>
      );
    }

    const val = user.permissions?.[secKey] || 'none';
    if (val === 'edit') {
      return (
        <span
          className="chip"
          style={{
            background: 'var(--green-100)',
            color: 'var(--green-700)',
            fontWeight: 600,
            fontSize: '10.5px',
            padding: '2px 8px',
          }}
        >
          <Icon name="check" size={11} /> Edit
        </span>
      );
    }
    if (val === 'view') {
      return (
        <span
          className="chip"
          style={{
            background: 'var(--blue-100)',
            color: 'var(--blue-500)',
            fontWeight: 600,
            fontSize: '10.5px',
            padding: '2px 8px',
          }}
        >
          <Icon name="eye" size={11} /> View
        </span>
      );
    }
    return (
      <span
        className="chip"
        style={{
          background: '#f0f2f1',
          color: 'var(--ink-400)',
          fontWeight: 500,
          fontSize: '10.5px',
          padding: '2px 8px',
        }}
      >
        None
      </span>
    );
  };

  return (
    <div className="threats-page" style={{ paddingBottom: 40 }}>
      {/* Header Banner */}
      <div className="page-head">
        <div>
          <h1>Team &amp; Access Control</h1>
          <p>
            Super Admin center to create administrative users and customize section permissions (View Only vs View &amp; Edit).
          </p>
        </div>

        {canEditUsers && (
          <button className="btn btn--green" onClick={openNew} id="users-add-btn">
            <Icon name="plus" size={16} /> Add New User
          </button>
        )}
      </div>

      {/* Stats Summary Row */}
      <section className="stats">
        <div className="stat">
          <span className="stat__icon" style={{ background: 'var(--green-100)', color: 'var(--green-700)' }}>
            <Icon name="users" />
          </span>
          <div>
            <b>{counts.total}</b>
            <small>Total Members</small>
          </div>
        </div>

        <div className="stat">
          <span className="stat__icon" style={{ background: 'var(--yellow-100)', color: '#b27a00' }}>
            <Icon name="crown" />
          </span>
          <div>
            <b>{counts.superCount}</b>
            <small>Super Admins</small>
          </div>
        </div>

        <div className="stat">
          <span className="stat__icon" style={{ background: '#e0f2fe', color: '#0284c7' }}>
            <Icon name="user" />
          </span>
          <div>
            <b>{counts.adminCount}</b>
            <small>Standard Admins</small>
          </div>
        </div>

        <div className="stat">
          <span className="stat__icon" style={{ background: 'var(--green-50)', color: 'var(--green-600)' }}>
            <Icon name="check" />
          </span>
          <div>
            <b>{counts.activeCount}</b>
            <small>Active Accounts</small>
          </div>
        </div>
      </section>

      {/* Filter and Search Toolbar */}
      <div className="toolbar">
        <div className="search" style={{ flex: '1 1 280px', maxWidth: 440 }}>
          <Icon name="search" size={16} />
          <input
            type="text"
            placeholder="Search by name, email, or designation..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            id="users-search"
          />
          {q && (
            <button
              type="button"
              onClick={() => setQ('')}
              aria-label="Clear search"
              style={{ color: 'var(--ink-400)', display: 'grid', placeItems: 'center', cursor: 'pointer' }}
            >
              <Icon name="close" size={14} />
            </button>
          )}
        </div>

        <div className="toolbar__spacer" />

        <div className="seg">
          <button
            type="button"
            className={roleFilter === 'all' ? 'on' : ''}
            onClick={() => setRoleFilter('all')}
            id="filter-role-all"
          >
            All Roles
          </button>
          <button
            type="button"
            className={roleFilter === 'superadmin' ? 'on' : ''}
            onClick={() => setRoleFilter('superadmin')}
            id="filter-role-superadmin"
          >
            Super Admin
          </button>
          <button
            type="button"
            className={roleFilter === 'admin' ? 'on' : ''}
            onClick={() => setRoleFilter('admin')}
            id="filter-role-admin"
          >
            Admin
          </button>
        </div>

        <div className="seg">
          <button
            type="button"
            className={statusFilter === 'all' ? 'on' : ''}
            onClick={() => setStatusFilter('all')}
            id="filter-status-all"
          >
            All Status
          </button>
          <button
            type="button"
            className={statusFilter === 'active' ? 'on' : ''}
            onClick={() => setStatusFilter('active')}
            id="filter-status-active"
          >
            Active
          </button>
          <button
            type="button"
            className={statusFilter === 'inactive' ? 'on gray' : ''}
            onClick={() => setStatusFilter('inactive')}
            id="filter-status-inactive"
          >
            Inactive
          </button>
        </div>
      </div>

      {/* Users List */}
      {loading ? (
        <div style={{ padding: '60px 0', textAlign: 'center' }}>
          <div className="spinner" style={{ margin: '0 auto 12px' }} />
          <p style={{ color: 'var(--ink-500)', fontSize: 13 }}>Loading users and permissions...</p>
        </div>
      ) : filtered.length === 0 ? (
        <Empty
          icon="users"
          title="No users found"
          text={q ? `No user records matching "${q}"` : 'No users created yet in this category.'}
          action={
            canEditUsers && (
              <button className="btn btn--green" onClick={openNew} style={{ marginTop: 12 }}>
                <Icon name="plus" /> Add First User
              </button>
            )
          }
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {filtered.map((u) => {
            const isSelf = u._id === currentAdmin?._id;
            const isSuper = u.role === 'superadmin';

            return (
              <div
                key={u._id}
                style={{
                  background: 'var(--surface)',
                  border: '1px solid var(--line)',
                  borderRadius: 'var(--radius)',
                  padding: '16px 20px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 20,
                  boxShadow: 'var(--shadow-sm)',
                  transition: 'all 0.2s var(--ease)',
                  flexWrap: 'wrap',
                }}
              >
                {/* User Identity Column */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 240, flex: 1 }}>
                  <div style={{ position: 'relative' }}>
                    <Avatar src={u.avatar} name={u.name} size={46} />
                    <span
                      style={{
                        position: 'absolute',
                        bottom: 0,
                        right: 0,
                        width: 12,
                        height: 12,
                        borderRadius: '50%',
                        border: '2px solid #fff',
                        background: u.status === 'active' ? '#10b981' : '#9ca3af',
                      }}
                      title={u.status === 'active' ? 'Active Account' : 'Inactive Account'}
                    />
                  </div>

                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <b style={{ fontSize: '14.5px', color: 'var(--ink-900)' }}>{u.name}</b>
                      {isSelf && (
                        <span
                          className="chip"
                          style={{ background: 'var(--green-50)', color: 'var(--green-700)', fontSize: '10px' }}
                        >
                          You
                        </span>
                      )}
                      {isSuper ? (
                        <span
                          className="chip"
                          style={{
                            background: 'var(--yellow-100)',
                            color: '#996300',
                            fontSize: '10.5px',
                            fontWeight: 700,
                          }}
                        >
                          <Icon name="crown" size={11} /> Super Admin
                        </span>
                      ) : (
                        <span
                          className="chip"
                          style={{
                            background: '#f1f5f9',
                            color: 'var(--ink-700)',
                            fontSize: '10.5px',
                            fontWeight: 600,
                          }}
                        >
                          <Icon name="user" size={11} /> Admin
                        </span>
                      )}
                      <span
                        className="chip"
                        style={{
                          background: u.status === 'active' ? 'var(--green-100)' : '#f3f4f6',
                          color: u.status === 'active' ? 'var(--green-700)' : 'var(--ink-400)',
                          fontSize: '10.5px',
                        }}
                      >
                        {u.status === 'active' ? 'Active' : 'Inactive'}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 4, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '12.5px', color: 'var(--ink-500)', display: 'flex', alignItems: 'center', gap: 4 }}>
                        <Icon name="mail" size={13} /> {u.email}
                      </span>
                      {u.phone && (
                        <span style={{ fontSize: '12px', color: 'var(--ink-400)', display: 'flex', alignItems: 'center', gap: 4 }}>
                          <Icon name="phone" size={12} /> {u.phone}
                        </span>
                      )}
                      {u.bio && (
                        <span style={{ fontSize: '12px', color: 'var(--ink-500)', fontStyle: 'italic' }}>
                          • {u.bio}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Section Permissions Matrix */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    background: '#f9fbfa',
                    border: '1px solid var(--line)',
                    borderRadius: 'var(--radius)',
                    padding: '8px 14px',
                    flexWrap: 'wrap',
                  }}
                >
                  <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--ink-400)', textTransform: 'uppercase', letterSpacing: '0.4px', marginRight: 4 }}>
                    Sections:
                  </span>
                  {SECTION_CONFIG.map((sec) => (
                    <div
                      key={sec.key}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        fontSize: '12px',
                        color: 'var(--ink-700)',
                      }}
                      title={`${sec.label} section access`}
                    >
                      <span style={{ color: 'var(--ink-400)', display: 'flex' }}>
                        <Icon name={sec.icon} size={13} />
                      </span>
                      <span style={{ fontWeight: 500 }}>{sec.label}:</span>
                      {renderPermissionBadge(u, sec.key)}
                    </div>
                  ))}
                </div>

                {/* Action Buttons */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {canEditUsers && (
                    <>
                      <button
                        className="btn btn--ghost btn--sm"
                        onClick={() => openEdit(u)}
                        title="Edit Permissions & Details"
                        id={`user-edit-${u._id}`}
                      >
                        <Icon name="edit" size={13} /> Configure Access
                      </button>

                      <button
                        className="btn btn--ghost btn--sm"
                        onClick={() => toggleStatus(u)}
                        title={u.status === 'active' ? 'Deactivate user' : 'Activate user'}
                        disabled={isSelf}
                        id={`user-toggle-${u._id}`}
                      >
                        {u.status === 'active' ? 'Deactivate' : 'Activate'}
                      </button>

                      {!isSelf && (
                        <button
                          className="mini-btn danger"
                          onClick={() => setToDelete(u)}
                          title="Delete user"
                          aria-label="Delete"
                          id={`user-delete-${u._id}`}
                        >
                          <Icon name="trash" size={15} />
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Drawer */}
      {drawerOpen && (
        <UserForm
          user={editingUser}
          onClose={closeDrawer}
          onSaved={handleSaved}
        />
      )}

      {/* Delete Confirmation */}
      {toDelete && (
        <ConfirmDialog
          title="Delete Team User?"
          text={`Are you sure you want to permanently delete "${toDelete.name}" (${toDelete.email})? They will immediately lose access to this admin dashboard.`}
          confirmText="Delete User"
          busy={deleting}
          onConfirm={confirmDelete}
          onCancel={() => setToDelete(null)}
        />
      )}
    </div>
  );
}
