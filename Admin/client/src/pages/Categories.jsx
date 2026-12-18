import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import Icon from '../components/Icon';
import { ConfirmDialog, Empty } from '../components/ui';
import CategoryForm from './CategoryForm';
import api, { assetUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';

export default function Categories() {
  const { isSuperAdmin, can } = useAuth();
  const { categories, loading, reload, connected, putCategory, dropCategory } = useData();
  const canEdit = isSuperAdmin || can('hotels', 'edit');

  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // all | active | hidden

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const stats = useMemo(() => {
    const active = categories.filter((c) => c.isActive !== false).length;
    const hidden = categories.length - active;
    return { total: categories.length, active, hidden };
  }, [categories]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return categories.filter((c) => {
      if (statusFilter === 'active' && c.isActive === false) return false;
      if (statusFilter === 'hidden' && c.isActive !== false) return false;
      if (!term) return true;
      return (
        c.name?.toLowerCase().includes(term) ||
        c.subtitle?.toLowerCase().includes(term) ||
        c.slug?.toLowerCase().includes(term)
      );
    });
  }, [categories, q, statusFilter]);

  const handleSaved = (saved) => {
    putCategory(saved);
    setDrawerOpen(false);
    setEditing(null);
  };

  const handleToggle = async (cat) => {
    if (!canEdit) return toast.error('Permission denied');
    setBusyId(cat._id);
    try {
      const { data } = await api.patch(`/categories/${cat._id}/toggle`, { isActive: cat.isActive === false });
      putCategory(data);
      toast.success(data.isActive ? `"${data.name}" is now visible in mobile app` : `"${data.name}" hidden from mobile app`);
    } catch (err) {
      toast.error(err.message || 'Failed to update visibility');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await api.delete(`/categories/${toDelete._id}`);
      dropCategory(toDelete._id);
      toast.success(`Deleted "${toDelete.name}"`);
      setToDelete(null);
    } catch (err) {
      toast.error(err.message || 'Failed to delete category');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h1>Explore Categories</h1>
            <span className={`sync-pill sync-pill--inline ${connected ? 'is-live' : ''}`}>
              <span className="sync-pill__dot" />
              {connected ? 'Live Socket.IO Sync' : 'Connecting...'}
            </span>
          </div>
          <p>Manage the "Explore by category" cards shown on the Travel Buddy mobile home screen.</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn--ghost" onClick={reload} disabled={loading}>
            <Icon name="refresh" size={16} />
            Refresh
          </button>
          {canEdit && (
            <button
              className="btn btn--green"
              onClick={() => {
                setEditing(null);
                setDrawerOpen(true);
              }}
              id="categories-add-btn"
            >
              <Icon name="plus" size={16} />
              Add Category
            </button>
          )}
        </div>
      </div>

      <div className="cats-kpis">
        <div className="card musers-kpi">
          <span className="musers-kpi__ico musers-kpi__ico--green">
            <Icon name="grid" size={18} />
          </span>
          <div>
            <b>{stats.total}</b>
            <small>Total Categories</small>
          </div>
        </div>
        <div className="card musers-kpi">
          <span className="musers-kpi__ico musers-kpi__ico--teal">
            <Icon name="phoneApp" size={18} />
          </span>
          <div>
            <b>{stats.active}</b>
            <small>Live in Mobile App</small>
          </div>
        </div>
        <div className="card musers-kpi">
          <span className="musers-kpi__ico musers-kpi__ico--red">
            <Icon name="eyeOff" size={18} />
          </span>
          <div>
            <b>{stats.hidden}</b>
            <small>Hidden</small>
          </div>
        </div>
      </div>

      <div className="card musers-toolbar">
        <div className="input-icon musers-search">
          <Icon name="search" size={16} />
          <input
            className="input"
            placeholder="Search categories (Sunny, Cool, Historical...)"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            id="categories-search"
          />
        </div>
        <div className="musers-filters">
          {[
            { id: 'all', label: `All (${stats.total})` },
            { id: 'active', label: `Live (${stats.active})` },
            { id: 'hidden', label: `Hidden (${stats.hidden})` },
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

      {loading ? (
        <div className="card" style={{ padding: 54, display: 'grid', placeItems: 'center' }}>
          <div className="spinner" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card">
          <Empty
            icon="grid"
            title="No categories found"
            text="Add trip categories like Sunny, Cool, Historical, Wild, Culture, or Tropical."
          />
        </div>
      ) : (
        <div className="cats-grid">
          {filtered.map((c) => {
            const isHidden = c.isActive === false;
            return (
              <article
                key={c._id}
                className={`cat-card ${isHidden ? 'is-hidden' : ''}`}
                style={{ background: c.bgColor || '#E1EFEA', color: c.textColor || '#164A3E' }}
              >
                <div className="cat-card__media">
                  {c.image ? (
                    <img src={assetUrl(c.image)} alt={c.name} loading="lazy" />
                  ) : (
                    <div className="cat-card__ph">
                      <Icon name="grid" size={28} />
                    </div>
                  )}
                  <span className="cat-card__order">#{c.displayOrder ?? 0}</span>
                  {isHidden && <span className="cat-card__hidden-tag">Hidden</span>}
                </div>

                <div className="cat-card__body">
                  <div className="cat-card__title">
                    <h3>{c.name}</h3>
                    <span className="cat-card__arrow" aria-hidden="true">↗</span>
                  </div>
                  <p className="cat-card__sub">{c.subtitle}</p>

                  {canEdit && (
                    <div className="cat-card__actions">
                      <button
                        type="button"
                        className="cat-card__btn"
                        disabled={busyId === c._id}
                        onClick={() => handleToggle(c)}
                      >
                        {isHidden ? 'Publish' : 'Hide'}
                      </button>
                      <div style={{ flex: 1 }} />
                      <button
                        type="button"
                        className="cat-card__ico"
                        onClick={() => {
                          setEditing(c);
                          setDrawerOpen(true);
                        }}
                        title="Edit category"
                      >
                        <Icon name="edit" size={15} />
                      </button>
                      <button
                        type="button"
                        className="cat-card__ico cat-card__ico--danger"
                        onClick={() => setToDelete(c)}
                        title="Delete category"
                      >
                        <Icon name="trash" size={15} />
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {drawerOpen && (
        <CategoryForm
          category={editing}
          onClose={() => {
            setDrawerOpen(false);
            setEditing(null);
          }}
          onSaved={handleSaved}
        />
      )}

      {toDelete && (
        <ConfirmDialog
          title="Delete Category"
          text={`Remove "${toDelete.name}" from Explore by category in the mobile app?`}
          confirmText="Delete Category"
          busy={deleting}
          onCancel={() => setToDelete(null)}
          onConfirm={handleDelete}
        />
      )}
    </>
  );
}
