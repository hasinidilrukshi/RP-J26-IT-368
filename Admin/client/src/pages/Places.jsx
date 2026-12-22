import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import Icon from '../components/Icon';
import { ConfirmDialog, Empty } from '../components/ui';
import PlaceForm from './PlaceForm';
import api, { assetUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const MONTHS = ['All Months', ...MONTH_NAMES];
const CURRENT_MONTH = new Date().toLocaleString('en-US', { month: 'long' });

export default function Places() {
  const { isSuperAdmin, can } = useAuth();
  const { places, loading, reload, connected, putPlace, dropPlace } = useData();
  const canEdit = isSuperAdmin || can('hotels', 'edit');

  const [q, setQ] = useState('');
  const [viewFilter, setViewFilter] = useState('all'); // all | home | december | more | hidden
  const [monthFilter, setMonthFilter] = useState('All Months');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const stats = useMemo(() => {
    const thisMonth = places.filter(
      (p) => p.isMonthlyPick && p.featuredMonth === CURRENT_MONTH && p.isActive !== false
    ).length;
    const active = places.filter((p) => p.isActive !== false).length;
    const hidden = places.length - active;
    return { total: places.length, thisMonth, active, hidden };
  }, [places]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return places.filter((p) => {
      if (viewFilter === 'this_month' && !(p.isMonthlyPick && p.featuredMonth === CURRENT_MONTH)) return false;
      if (viewFilter === 'active' && p.isActive === false) return false;
      if (viewFilter === 'hidden' && p.isActive !== false) return false;
      if (monthFilter !== 'All Months' && p.featuredMonth !== monthFilter) return false;
      if (!term) return true;
      return (
        p.name?.toLowerCase().includes(term) ||
        p.region?.toLowerCase().includes(term) ||
        p.category?.toLowerCase().includes(term) ||
        p.tagline?.toLowerCase().includes(term)
      );
    });
  }, [places, q, viewFilter, monthFilter]);

  const handleSaved = (saved) => {
    putPlace(saved);
    setDrawerOpen(false);
    setEditing(null);
  };

  const togglePlacement = async (place, patch, successMsg) => {
    if (!canEdit) return toast.error('Permission denied');
    setBusyId(place._id);
    try {
      const { data } = await api.patch(`/places/${place._id}/placement`, patch);
      putPlace(data);
      toast.success(successMsg);
    } catch (err) {
      toast.error(err.message || 'Failed to update placement');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await api.delete(`/places/${toDelete._id}`);
      dropPlace(toDelete._id);
      toast.success(`Deleted ${toDelete.name}`);
      setToDelete(null);
    } catch (err) {
      toast.error(err.message || 'Failed to delete place');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h1>Places to Visit</h1>
            <span className={`sync-pill sync-pill--inline ${connected ? 'is-live' : ''}`}>
              <span className="sync-pill__dot" />
              {connected ? 'Live Socket.IO Sync' : 'Connecting...'}
            </span>
          </div>
          <p>Curate Sri Lanka destinations for the mobile app — control Main Home picks and December Edit highlights.</p>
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
              id="places-add-btn"
            >
              <Icon name="plus" size={16} />
              Add Place
            </button>
          )}
        </div>
      </div>

      <div className="musers-kpis">
        <div className="card musers-kpi">
          <span className="musers-kpi__ico musers-kpi__ico--green">
            <Icon name="pin" size={18} />
          </span>
          <div>
            <b>{stats.total}</b>
            <small>Total Places</small>
          </div>
        </div>
        <div className="card musers-kpi">
          <span className="musers-kpi__ico musers-kpi__ico--amber">
            <Icon name="calendar" size={18} />
          </span>
          <div>
            <b>{stats.thisMonth}</b>
            <small>{CURRENT_MONTH} Picks (Home)</small>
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
            placeholder="Search places, regions, categories..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            id="places-search"
          />
        </div>

        <div className="musers-filters">
          {[
            { id: 'all', label: `All (${stats.total})` },
            { id: 'this_month', label: `This Month: ${CURRENT_MONTH} (${stats.thisMonth})` },
            { id: 'active', label: `Live (${stats.active})` },
            { id: 'hidden', label: `Hidden (${stats.hidden})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`musers-filter ${viewFilter === tab.id ? 'is-active' : ''}`}
              onClick={() => setViewFilter(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <select
          className="input"
          style={{ width: 'auto', minWidth: 140 }}
          value={monthFilter}
          onChange={(e) => setMonthFilter(e.target.value)}
          aria-label="Filter by featured month"
        >
          {MONTHS.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="card" style={{ padding: 54, display: 'grid', placeItems: 'center' }}>
          <div className="spinner" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card">
          <Empty
            icon="pin"
            title="No places found"
            text="Add Sri Lanka destinations or adjust your filters to manage what shows in the mobile app."
          />
        </div>
      ) : (
        <div className="places-grid">
          {filtered.map((p) => {
            const isHidden = p.isActive === false;
            return (
              <article key={p._id} className={`card pcard ${isHidden ? 'is-hidden' : ''}`}>
                <div className="pcard__media">
                  {p.image ? (
                    <img src={assetUrl(p.image)} alt={p.name} loading="lazy" />
                  ) : (
                    <div className="pcard__ph">
                      <Icon name="pin" size={32} />
                    </div>
                  )}
                  <span className="pcard__cat">{p.category}</span>
                  <div className="pcard__badges">
                    {p.isMonthlyPick && (
                      <span className="pcard__badge pcard__badge--month">{p.featuredMonth} Pick</span>
                    )}
                    {isHidden && <span className="pcard__badge pcard__badge--hidden">Hidden</span>}
                  </div>
                </div>

                <div className="pcard__body">
                  <div className="pcard__head">
                    <div>
                      <h3>{p.name}</h3>
                      <div className="pcard__region">
                        <Icon name="pin" size={13} />
                        <span>{p.region}</span>
                      </div>
                    </div>
                  </div>

                  {p.tagline && <p className="pcard__tagline">{p.tagline}</p>}

                  {canEdit && (
                    <div className="pcard__toggles">
                      <button
                        type="button"
                        disabled={busyId === p._id}
                        className={`pcard__pill pcard__pill--amber ${p.isMonthlyPick ? 'is-on' : ''}`}
                        onClick={() =>
                          togglePlacement(
                            p,
                            { isMonthlyPick: !p.isMonthlyPick, showOnHome: !p.isMonthlyPick },
                            !p.isMonthlyPick
                              ? `${p.name} added to ${p.featuredMonth || CURRENT_MONTH} picks`
                              : `${p.name} removed from ${p.featuredMonth || CURRENT_MONTH} picks`
                          )
                        }
                        title="Toggle Monthly Pick (shown on mobile Home screen)"
                      >
                        <Icon name="calendar" size={13} />
                        {p.isMonthlyPick ? `${p.featuredMonth || CURRENT_MONTH} Pick` : 'Set Monthly Pick'}
                      </button>

                      <select
                        className="pcard__month-select"
                        disabled={busyId === p._id}
                        value={p.featuredMonth || CURRENT_MONTH}
                        onChange={(e) =>
                          togglePlacement(
                            p,
                            { featuredMonth: e.target.value, isMonthlyPick: true, showOnHome: true },
                            `${p.name} set as ${e.target.value} pick`
                          )
                        }
                        aria-label={`Choose month for ${p.name}`}
                        title="Choose featured month"
                      >
                        {MONTH_NAMES.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {canEdit && (
                    <div className="pcard__foot">
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        disabled={busyId === p._id}
                        onClick={() =>
                          togglePlacement(
                            p,
                            { isActive: isHidden },
                            isHidden ? `${p.name} published to mobile app` : `${p.name} hidden from mobile app`
                          )
                        }
                      >
                        {isHidden ? 'Publish' : 'Hide'}
                      </button>
                      <div style={{ flex: 1 }} />
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => {
                          setEditing(p);
                          setDrawerOpen(true);
                        }}
                        title="Edit place"
                      >
                        <Icon name="edit" size={16} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        style={{ color: 'var(--red-500)' }}
                        onClick={() => setToDelete(p)}
                        title="Delete place"
                      >
                        <Icon name="trash" size={16} />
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
        <PlaceForm
          place={editing}
          onClose={() => {
            setDrawerOpen(false);
            setEditing(null);
          }}
          onSaved={handleSaved}
        />
      )}

      {toDelete && (
        <ConfirmDialog
          title="Delete Place"
          text={`Remove "${toDelete.name}" from MongoDB and the Ceylon Path mobile app?`}
          confirmText="Delete Place"
          busy={deleting}
          onCancel={() => setToDelete(null)}
          onConfirm={handleDelete}
        />
      )}
    </>
  );
}
