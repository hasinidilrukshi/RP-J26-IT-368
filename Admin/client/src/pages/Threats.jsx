import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import Icon from '../components/Icon';
import { ConfirmDialog, Empty, SeverityChip, StateChip } from '../components/ui';
import ThreatForm from './ThreatForm';
import api, { assetUrl } from '../api/client';
import { useData } from '../context/DataContext';
import { SEVERITIES, THREAT_TYPES, fmtRadius, shortPlace, threatState, timeAgo } from '../constants';
import { useAuth } from '../context/AuthContext';

const STATUS_TABS = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'Active' },
  { key: 'expired', label: 'Expired' },
  { key: 'resolved', label: 'Resolved' },
];

export default function Threats() {
  const { threats, loading, putThreat, dropThreat } = useData();
  const { isSuperAdmin, can } = useAuth();
  const canEdit = isSuperAdmin || can('threats', 'edit');
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState('all');
  const [type, setType] = useState('');
  const [severity, setSeverity] = useState('');
  const [sort, setSort] = useState('newest');
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const q = (params.get('q') || '').toLowerCase();
  const editId = params.get('edit');
  const creating = params.get('new') === '1';
  const editing = editId ? threats.find((t) => t._id === editId) : null;

  const closeForm = () => {
    const next = new URLSearchParams(params);
    next.delete('new');
    next.delete('edit');
    setParams(next, { replace: true });
  };
  const openEdit = (id) => {
    const next = new URLSearchParams(params);
    next.set('edit', id);
    setParams(next);
  };
  const openNew = () => {
    const next = new URLSearchParams(params);
    next.set('new', '1');
    setParams(next);
  };

  const counts = useMemo(() => {
    const c = { all: threats.length, active: 0, expired: 0, resolved: 0 };
    threats.forEach((t) => c[threatState(t)]++);
    return c;
  }, [threats]);

  const list = useMemo(() => {
    const sevRank = { critical: 4, high: 3, medium: 2, low: 1 };
    return threats
      .filter((t) => status === 'all' || threatState(t) === status)
      .filter((t) => !type || t.type === type)
      .filter((t) => !severity || t.severity === severity)
      .filter((t) => !q || `${t.title} ${t.description} ${t.address}`.toLowerCase().includes(q))
      .sort((a, b) =>
        sort === 'severity'
          ? sevRank[b.severity] - sevRank[a.severity]
          : sort === 'oldest'
            ? new Date(a.createdAt) - new Date(b.createdAt)
            : new Date(b.createdAt) - new Date(a.createdAt)
      );
  }, [threats, status, type, severity, q, sort]);

  const toggleStatus = async (t) => {
    const next = t.status === 'active' ? 'resolved' : 'active';
    try {
      const { data } = await api.patch(`/threats/${t._id}/status`, { status: next });
      putThreat(data);
      toast.success(next === 'resolved' ? 'Marked as resolved – hidden from app' : 'Threat re-activated on app');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await api.delete(`/threats/${toDelete._id}`);
      dropThreat(toDelete._id);
      toast.success('Threat deleted');
      setToDelete(null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Threat Alerts</h1>
          <p>Create and manage hazards. Every change is pushed live to the mobile app’s threat detector.</p>
        </div>
        {canEdit ? (
          <button className="btn btn--yellow" onClick={openNew} id="threats-add">
            <Icon name="plus" /> Add Threat
          </button>
        ) : (
          <span
            className="chip"
            style={{
              background: 'var(--blue-100)',
              color: 'var(--blue-500)',
              fontSize: '12px',
              padding: '6px 14px',
              fontWeight: 600,
            }}
          >
            <Icon name="eye" size={14} /> View Only Access
          </span>
        )}
      </div>

      <div className="toolbar">
        <div className="tabs" role="tablist">
          {STATUS_TABS.map((s) => (
            <button key={s.key} className={status === s.key ? 'on' : ''} onClick={() => setStatus(s.key)} id={`threats-tab-${s.key}`}>
              {s.label} <span>{counts[s.key]}</span>
            </button>
          ))}
        </div>
        <div className="toolbar__spacer" />
        <select className="select" value={type} onChange={(e) => setType(e.target.value)} id="threats-filter-type" aria-label="Filter by type">
          <option value="">All types</option>
          {Object.entries(THREAT_TYPES).map(([k, t]) => (
            <option key={k} value={k}>
              {t.label}
            </option>
          ))}
        </select>
        <select className="select" value={severity} onChange={(e) => setSeverity(e.target.value)} id="threats-filter-severity" aria-label="Filter by severity">
          <option value="">All severities</option>
          {Object.entries(SEVERITIES).map(([k, s]) => (
            <option key={k} value={k}>
              {s.label}
            </option>
          ))}
        </select>
        <select className="select" value={sort} onChange={(e) => setSort(e.target.value)} id="threats-sort" aria-label="Sort">
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="severity">Most severe</option>
        </select>
      </div>

      {loading ? (
        <div className="threat-grid">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="skeleton" style={{ height: 300, borderRadius: 18 }} />
          ))}
        </div>
      ) : list.length === 0 ? (
        <div className="card">
          <Empty
            icon="shield"
            title={threats.length ? 'No threats match your filters' : 'No threats reported yet'}
            text={threats.length ? 'Try a different filter or search term.' : 'Report a hazard and it will appear instantly on the mobile app.'}
            action={
              <button className="btn btn--yellow" onClick={openNew}>
                <Icon name="plus" /> Add Threat
              </button>
            }
          />
        </div>
      ) : (
        <div className="threat-grid">
          {list.map((t, i) => {
            const tt = THREAT_TYPES[t.type] || THREAT_TYPES.other;
            const state = threatState(t);
            return (
              <article
                className="tcard"
                key={t._id}
                style={{ '--sev': SEVERITIES[t.severity].color, animationDelay: `${Math.min(i, 12) * 40}ms` }}
              >
                <div className="tcard__media">
                  {t.image ? (
                    <img src={assetUrl(t.image)} alt={t.title} loading="lazy" />
                  ) : (
                    <div className="ph" style={{ background: tt.bg, color: tt.color }}>
                      <Icon name={t.type} />
                    </div>
                  )}
                  <div className="tcard__badges" style={{ justifyContent: 'flex-end' }}>
                    <StateChip state={state} />
                  </div>
                </div>
                <div className="tcard__body">
                  <div className="tcard__type" style={{ color: tt.color }}>
                    <Icon name={t.type} /> {tt.label}
                  </div>
                  <h3>{t.title}</h3>
                  {t.description && <p>{t.description}</p>}
                  <div className="tcard__meta">
                    <div className="loc">
                      <Icon name="pin" />
                      <span>{shortPlace(t.address) || `${t.lat.toFixed(3)}, ${t.lng.toFixed(3)}`}</span>
                    </div>
                    <div className="loc">
                      <Icon name="target" />
                      <span>{fmtRadius(t.radius)}</span>
                    </div>
                    <div className="loc">
                      <Icon name="clock" />
                      <span>
                        {t.expiresAt
                          ? `${state === 'expired' ? 'Expired' : 'Expires'} ${new Date(t.expiresAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}`
                          : timeAgo(t.createdAt)}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="tcard__foot">
                  {canEdit ? (
                    <>
                      <label className="toggle grow" title="Active threats are shown on the app">
                        <input type="checkbox" checked={t.status === 'active'} onChange={() => toggleStatus(t)} />
                        <span className="toggle__track" />
                        {t.status === 'active' ? 'Active' : 'Resolved'}
                      </label>
                      <button className="mini-btn" onClick={() => openEdit(t._id)} aria-label="Edit" id={`threat-edit-${t._id}`}>
                        <Icon name="edit" />
                      </button>
                      <button className="mini-btn danger" onClick={() => setToDelete(t)} aria-label="Delete" id={`threat-delete-${t._id}`}>
                        <Icon name="trash" />
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="chip" style={{ background: t.status === 'active' ? 'var(--green-100)' : '#f0f2f1', color: t.status === 'active' ? 'var(--green-700)' : 'var(--ink-500)' }}>
                        Status: {t.status === 'active' ? 'Active' : 'Resolved'}
                      </span>
                      <div style={{ flex: 1 }} />
                      <button className="mini-btn" onClick={() => openEdit(t._id)} aria-label="View Details" title="View details" id={`threat-view-${t._id}`}>
                        <Icon name="eye" />
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {(creating || editing) && (
        <ThreatForm
          key={editing?._id || 'new'}
          threat={editing}
          onClose={closeForm}
          onSaved={(t) => {
            putThreat(t);
            closeForm();
          }}
        />
      )}

      {toDelete && (
        <ConfirmDialog
          title="Delete this threat?"
          text={`“${toDelete.title}” will be removed from the mobile app immediately.`}
          busy={deleting}
          onConfirm={confirmDelete}
          onCancel={() => setToDelete(null)}
        />
      )}
    </>
  );
}
