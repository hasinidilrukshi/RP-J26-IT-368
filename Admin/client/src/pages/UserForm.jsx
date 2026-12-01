import { useState } from 'react';
import toast from 'react-hot-toast';
import Icon from '../components/Icon';
import { Drawer } from '../components/ui';
import api, { tokenStore } from '../api/client';

const SECTIONS = [
  { key: 'threats', label: 'Threat Detector', desc: 'Publish, update and resolve road hazards and live alerts', options: ['none', 'view', 'edit'] },
  { key: 'hotels', label: 'Hotels (Route Planner)', desc: 'Add and curate stay recommendations along trip routes', options: ['none', 'view', 'edit'] },
  { key: 'liveMap', label: 'Geospatial Live Map', desc: 'View live hazards radius zones and hotel pins on the interactive map', options: ['none', 'view'] },
  { key: 'stats', label: 'Dashboard & Analytics', desc: 'View tourism safety metrics, counts and breakdowns', options: ['none', 'view'] },
  { key: 'users', label: 'User & Team Management', desc: 'Add new admin users and configure section permissions', options: ['none', 'view', 'edit'] },
];

export default function UserForm({ user, onClose, onSaved }) {
  const editing = Boolean(user);
  const [form, setForm] = useState(() => ({
    name: user?.name || '',
    email: user?.email || '',
    password: '',
    phone: user?.phone || '',
    bio: user?.bio || '',
    role: user?.role || 'admin',
    status: user?.status || 'active',
    permissions: user?.permissions || {
      threats: 'edit',
      hotels: 'view',
      liveMap: 'view',
      stats: 'view',
      users: 'none',
    },
  }));
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }));

  const setPerm = (section, val) => {
    setForm((f) => ({
      ...f,
      permissions: {
        ...f.permissions,
        [section]: val,
      },
    }));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error('Full name is required');
    if (!form.email.trim()) return toast.error('Email address is required');
    if (!editing && (!form.password || form.password.length < 6)) {
      return toast.error('Password must be at least 6 characters');
    }
    if (editing && form.password && form.password.length < 6) {
      return toast.error('Password must be at least 6 characters');
    }

    const payload = {
      name: form.name.trim(),
      email: form.email.trim().toLowerCase(),
      phone: form.phone.trim(),
      bio: form.bio.trim(),
      role: form.role,
      status: form.status,
      permissions:
        form.role === 'superadmin'
          ? { threats: 'edit', hotels: 'edit', liveMap: 'view', stats: 'view', users: 'edit' }
          : form.permissions,
    };

    if (form.password) payload.password = form.password;

    setBusy(true);
    if (
      tokenStore.get() === 'demo_jwt_token' ||
      (editing && (String(user._id).startsWith('user_demo_') || String(user._id).startsWith('admin_demo_')))
    ) {
      const savedDemo = editing
        ? { ...user, ...payload }
        : { ...payload, _id: `user_demo_${Date.now()}`, createdAt: new Date().toISOString() };
      toast.success(editing ? 'User updated' : 'New user created');
      onSaved(savedDemo);
      setBusy(false);
      return;
    }
    try {
      const { data } = editing ? await api.put(`/users/${user._id}`, payload) : await api.post('/users', payload);
      toast.success(editing ? 'User updated in database' : 'New user created in database');
      onSaved(data);
    } catch (err) {
      toast.error(err.message || 'Failed to save user');
    } finally {
      setBusy(false);
    }
  };

  const isSuper = form.role === 'superadmin';

  return (
    <Drawer
      icon="users"
      iconBg="#e3f3ec"
      iconColor="#107a5c"
      title={editing ? 'Edit Team Member' : 'Add New Admin User'}
      subtitle="Configure account access and choose which sections this user can view or edit"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose} id="user-form-cancel">
            Cancel
          </button>
          <button type="submit" form="user-form" className="btn btn--green" disabled={busy} id="user-form-save">
            {busy ? <span className="spinner" /> : <><Icon name="check" /> {editing ? 'Save Changes' : 'Create User'}</>}
          </button>
        </>
      }
    >
      <form id="user-form" onSubmit={submit}>
        <div className="form-section">
          <div className="form-section__title">User Information</div>
          <div className="field">
            <label htmlFor="user-name">Full Name <em>*</em></label>
            <input
              id="user-name"
              className="input"
              placeholder="e.g. David Silva"
              value={form.name}
              onChange={set('name')}
              required
            />
          </div>

          <div className="grid-2">
            <div className="field">
              <label htmlFor="user-email">Email Address <em>*</em></label>
              <input
                id="user-email"
                type="email"
                className="input"
                placeholder="name@travelbuddy.com"
                value={form.email}
                onChange={set('email')}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="user-pass">
                {editing ? 'New Password (leave blank to keep current)' : 'Password *'}
              </label>
              <input
                id="user-pass"
                type="password"
                className="input"
                placeholder="Min 6 characters"
                value={form.password}
                onChange={set('password')}
                required={!editing}
              />
            </div>
          </div>

          <div className="grid-2">
            <div className="field">
              <label htmlFor="user-phone">Phone Number</label>
              <input
                id="user-phone"
                className="input"
                placeholder="+94 77 ..."
                value={form.phone}
                onChange={set('phone')}
              />
            </div>

            <div className="field">
              <label>Role</label>
              <div className="seg" style={{ width: '100%' }}>
                <button
                  type="button"
                  style={{ flex: 1, justifyContent: 'center' }}
                  className={form.role === 'admin' ? 'on' : ''}
                  onClick={() => setForm((f) => ({ ...f, role: 'admin' }))}
                  id="role-admin"
                >
                  <Icon name="user" size={14} /> Admin
                </button>
                <button
                  type="button"
                  style={{ flex: 1, justifyContent: 'center' }}
                  className={form.role === 'superadmin' ? 'on' : ''}
                  onClick={() => setForm((f) => ({ ...f, role: 'superadmin' }))}
                  id="role-superadmin"
                >
                  <Icon name="crown" size={14} /> Super Admin
                </button>
              </div>
            </div>
          </div>

          <div className="field">
            <label htmlFor="user-bio">Designation / Role Title</label>
            <input
              id="user-bio"
              className="input"
              placeholder="e.g. Field Operations Officer, Route Safety Inspector"
              value={form.bio}
              onChange={set('bio')}
            />
          </div>

          <div className="field">
            <label>Account Status</label>
            <div className="seg">
              <button
                type="button"
                className={form.status === 'active' ? 'on' : ''}
                onClick={() => setForm((f) => ({ ...f, status: 'active' }))}
                id="status-active"
              >
                <Icon name="check" size={14} /> Active
              </button>
              <button
                type="button"
                className={form.status === 'inactive' ? 'on gray' : ''}
                onClick={() => setForm((f) => ({ ...f, status: 'inactive' }))}
                id="status-inactive"
              >
                <Icon name="close" size={14} /> Inactive
              </button>
            </div>
          </div>
        </div>

        <div className="form-section">
          <div className="form-section__title">
            Section Access &amp; Permissions
          </div>

          {isSuper ? (
            <div
              style={{
                background: 'var(--green-50)',
                color: 'var(--green-800)',
                border: '1px solid var(--green-100)',
                borderRadius: 'var(--radius)',
                padding: '14px 16px',
                fontSize: '13px',
                display: 'flex',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <Icon name="crown" size={24} style={{ color: 'var(--green-700)', flexShrink: 0 }} />
              <div>
                <b>Super Admin Privilege</b>
                <div style={{ fontSize: '12px', marginTop: 2, color: 'var(--green-700)' }}>
                  This user automatically has full unrestricted access (View &amp; Edit) across all dashboard sections and user management.
                </div>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <p style={{ fontSize: '12.5px', color: 'var(--ink-500)', margin: '0 0 4px' }}>
                Select what sections this admin user can access and whether they have <b>View only</b> or <b>View &amp; Edit</b> privileges:
              </p>

              {SECTIONS.map((sec) => {
                const currentVal = form.permissions?.[sec.key] || 'none';
                return (
                  <div
                    key={sec.key}
                    style={{
                      background: '#fff',
                      border: '1.5px solid var(--line)',
                      borderRadius: 'var(--radius)',
                      padding: '12px 14px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 16,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 200 }}>
                      <b style={{ fontSize: '13px', color: 'var(--ink-900)' }}>{sec.label}</b>
                      <p style={{ fontSize: '11.5px', color: 'var(--ink-500)', marginTop: 2 }}>{sec.desc}</p>
                    </div>

                    <div className="seg">
                      {sec.options.includes('none') && (
                        <button
                          type="button"
                          className={currentVal === 'none' ? 'on gray' : ''}
                          onClick={() => setPerm(sec.key, 'none')}
                          id={`perm-${sec.key}-none`}
                        >
                          No Access
                        </button>
                      )}
                      {sec.options.includes('view') && (
                        <button
                          type="button"
                          className={currentVal === 'view' ? 'on' : ''}
                          onClick={() => setPerm(sec.key, 'view')}
                          id={`perm-${sec.key}-view`}
                        >
                          View Only
                        </button>
                      )}
                      {sec.options.includes('edit') && (
                        <button
                          type="button"
                          className={currentVal === 'edit' ? 'on' : ''}
                          onClick={() => setPerm(sec.key, 'edit')}
                          id={`perm-${sec.key}-edit`}
                        >
                          View &amp; Edit
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </form>
    </Drawer>
  );
}
