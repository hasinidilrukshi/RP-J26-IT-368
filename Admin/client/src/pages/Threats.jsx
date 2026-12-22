import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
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
  { key: 'pending', label: 'Pending Review' },
  { key: 'approved', label: 'Approved / Live' },
  { key: 'rejected', label: 'Hidden / Rejected' },
  { key: 'expired', label: 'Expired' },
  { key: 'resolved', label: 'Resolved' },
];

const isMobileReport = (t) =>
  t.source === 'mobile_user' || Boolean(t.reportedBy) || (Array.isArray(t.reporters) && t.reporters.length > 0);

const getReporterName = (t) => {
  if (t.reporterUsername) return `@${t.reporterUsername}`;
  if (t.reporterName) return t.reporterName;
  if (typeof t.reportedBy === 'string' && t.reportedBy.trim()) return t.reportedBy.trim();
  if (Array.isArray(t.reporters) && t.reporters.length > 0) {
    const first = t.reporters[0];
    return typeof first === 'string' ? first : first?.username ? `@${first.username}` : first?.name || 'Mobile User';
  }
  return 'Mobile User';
};

const formatReporterChip = (r) => {
  if (typeof r === 'string') return r;
  if (r?.username) return `@${r.username}`;
  return r?.name || 'User';
};

const getApproval = (t) => {
  if (t.approvalStatus) return t.approvalStatus;
  if (isMobileReport(t)) {
    const count = t.reportCount || (Array.isArray(t.reporters) ? t.reporters.length : 1) || 1;
    if (t.status === 'active') return count >= 3 ? 'auto_approved' : 'approved';
    return 'pending';
  }
  return 'approved';
};

const PAGE_SIZE = 6;

function Pagination({ page, total, onChange }) {
  const totalPages = Math.ceil(total / PAGE_SIZE);
  if (totalPages <= 1) return null;
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * PAGE_SIZE + 1;
  const end = Math.min(total, safePage * PAGE_SIZE);

  return (
    <div className="pager">
      <span className="pager__info">
        Showing {start}–{end} of {total}
      </span>
      <div className="pager__btns">
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          disabled={safePage <= 1}
          onClick={() => onChange(safePage - 1)}
        >
          <Icon name="chevronLeft" size={14} /> Prev
        </button>
        {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((n) => (
          <button
            key={n}
            type="button"
            className={`pager__num ${n === safePage ? 'is-active' : ''}`}
            onClick={() => onChange(n)}
          >
            {n}
          </button>
        ))}
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          disabled={safePage >= totalPages}
          onClick={() => onChange(safePage + 1)}
        >
          Next <Icon name="chevronRight" size={14} />
        </button>
      </div>
    </div>
  );
}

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
  const [detailThreat, setDetailThreat] = useState(null);
  const [moderatingId, setModeratingId] = useState(null);
  const [mobilePage, setMobilePage] = useState(1);
  const [adminPage, setAdminPage] = useState(1);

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
    const c = { all: threats.length, pending: 0, approved: 0, rejected: 0, expired: 0, resolved: 0 };
    threats.forEach((t) => {
      const ap = getApproval(t);
      if (ap === 'pending') c.pending += 1;
      else if (ap === 'rejected') c.rejected += 1;
      else if (threatState(t) === 'active') c.approved += 1;
      if (threatState(t) === 'expired') c.expired += 1;
      if (threatState(t) === 'resolved' && ap !== 'rejected') c.resolved += 1;
    });
    return c;
  }, [threats]);

  const list = useMemo(() => {
    const sevRank = { critical: 4, high: 3, medium: 2, low: 1 };
    return threats
      .filter((t) => {
        const ap = getApproval(t);
        if (status === 'all') return true;
        if (status === 'pending') return ap === 'pending';
        if (status === 'rejected') return ap === 'rejected';
        if (status === 'approved') return (ap === 'approved' || ap === 'auto_approved') && threatState(t) === 'active';
        return threatState(t) === status;
      })
      .filter((t) => !type || t.type === type)
      .filter((t) => !severity || t.severity === severity)
      .filter((t) => !q || `${t.title} ${t.description} ${t.address} ${t.reporterName || ''} ${t.reporterUsername || ''}`.toLowerCase().includes(q))
      .sort((a, b) =>
        sort === 'severity'
          ? sevRank[b.severity] - sevRank[a.severity]
          : sort === 'oldest'
            ? new Date(a.createdAt) - new Date(b.createdAt)
            : new Date(b.createdAt) - new Date(a.createdAt)
      );
  }, [threats, status, type, severity, q, sort]);

  const mobileList = useMemo(() => list.filter((t) => isMobileReport(t)), [list]);
  const adminList = useMemo(() => list.filter((t) => !isMobileReport(t)), [list]);

  const safeMobilePage = Math.min(mobilePage, Math.max(1, Math.ceil(mobileList.length / PAGE_SIZE)));
  const safeAdminPage = Math.min(adminPage, Math.max(1, Math.ceil(adminList.length / PAGE_SIZE)));
  const pagedMobile = useMemo(
    () => mobileList.slice((safeMobilePage - 1) * PAGE_SIZE, safeMobilePage * PAGE_SIZE),
    [mobileList, safeMobilePage]
  );
  const pagedAdmin = useMemo(
    () => adminList.slice((safeAdminPage - 1) * PAGE_SIZE, safeAdminPage * PAGE_SIZE),
    [adminList, safeAdminPage]
  );

  const approveThreat = async (t) => {
    setModeratingId(t._id);
    try {
      const { data } = await api.patch(`/threats/${t._id}/approve`);
      putThreat(data);
      if (detailThreat?._id === t._id) setDetailThreat(data);
      toast.success(`Approved "${data.title}" — now live on mobile app`);
    } catch (err) {
      toast.error(err.message || 'Failed to approve');
    } finally {
      setModeratingId(null);
    }
  };

  const rejectThreat = async (t) => {
    setModeratingId(t._id);
    try {
      const { data } = await api.patch(`/threats/${t._id}/reject`, { reason: 'Hidden by admin' });
      putThreat(data);
      if (detailThreat?._id === t._id) setDetailThreat(data);
      toast.success(`Hidden "${data.title}" from mobile app`);
    } catch (err) {
      toast.error(err.message || 'Failed to hide');
    } finally {
      setModeratingId(null);
    }
  };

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
      ) : (
        <>
          {/* ── SECTION 1: MOBILE USER THREAT REPORTS ── */}
          <section className="tsection tsection--mobile">
            <div className="tsection__head">
              <div className="tsection__title">
                <span className="tsection__ico tsection__ico--mobile">
                  <Icon name="phoneApp" size={17} />
                </span>
                <div>
                  <h2>Mobile User Threat Reports</h2>
                  <p>Submitted by logged-in Ceylon Path mobile users · Auto-confirms at 3+ reports within 1 km</p>
                </div>
              </div>
              <span className="tsection__count">{mobileList.length} reports</span>
            </div>

            {mobileList.length === 0 ? (
              <div className="tsection__empty">
                <Icon name="phoneApp" size={20} />
                <span>
                  No mobile user threat reports in this view. Reports submitted from the mobile app appear here for
                  admin confirmation.
                </span>
              </div>
            ) : (
              <>
                <div className="threat-grid">
                  {pagedMobile.map((t, i) => {
                  const tt = THREAT_TYPES[t.type] || THREAT_TYPES.other;
                  const state = threatState(t);
                  const ap = getApproval(t);
                  const repCount = t.reportCount || (Array.isArray(t.reporters) ? t.reporters.length : 1) || 1;
                  const progressPct = Math.min(100, Math.round((repCount / 3) * 100));

                  return (
                    <article
                      className="tcard tcard--mobile"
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
                        <div className="tcard__badges" style={{ justifyContent: 'space-between' }}>
                          <span className="chip tcard__mod-chip tcard__mod-chip--mobile">
                            <Icon name="phoneApp" size={11} /> Mobile User
                          </span>
                          {ap === 'pending' ? (
                            <span className="chip tcard__mod-chip tcard__mod-chip--pending">Pending Accept</span>
                          ) : ap === 'auto_approved' ? (
                            <span className="chip tcard__mod-chip tcard__mod-chip--auto">Auto-Confirmed (3+)</span>
                          ) : ap === 'rejected' ? (
                            <span className="chip tcard__mod-chip tcard__mod-chip--rejected">Hidden</span>
                          ) : (
                            <StateChip state={state} />
                          )}
                        </div>
                      </div>

                      <div className="tcard__body" style={{ cursor: 'pointer' }} onClick={() => setDetailThreat(t)}>
                        <div className="tcard__type" style={{ color: tt.color }}>
                          <Icon name={t.type} /> {tt.label}
                          <span className="tcard__reporter">· by {getReporterName(t)}</span>
                        </div>
                        <h3>{t.title}</h3>
                        {t.description && <p>{t.description}</p>}

                        {/* Same-location crowd consensus bar */}
                        <div className="tcard__crowd">
                          <div className="tcard__crowd-top">
                            <span>
                              <Icon name="pin" size={12} /> Same location (1 km):{' '}
                              <b>{repCount >= 3 ? `${repCount} users confirmed` : `${repCount}/3 reports`}</b>
                            </span>
                            <small>{repCount >= 3 ? 'Auto-Verified' : `${3 - repCount} more to auto-confirm`}</small>
                          </div>
                          <div className="tcard__crowd-bar">
                            <div
                              className={`tcard__crowd-fill ${repCount >= 3 ? 'is-full' : ''}`}
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                          {Array.isArray(t.reporters) && t.reporters.length > 0 && (
                            <div className="tcard__crowd-users">
                              {t.reporters.slice(0, 4).map((r, idx) => (
                                <span key={idx} className="musers-handle">
                                  {formatReporterChip(r)}
                                </span>
                              ))}
                              {t.reporters.length > 4 && (
                                <span className="musers-handle">+{t.reporters.length - 4} more</span>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="tcard__meta">
                          <div className="loc">
                            <Icon name="pin" />
                            <span>{shortPlace(t.address) || `${t.lat?.toFixed(3)}, ${t.lng?.toFixed(3)}`}</span>
                          </div>
                          <div className="loc">
                            <Icon name="clock" />
                            <span>{timeAgo(t.createdAt)}</span>
                          </div>
                        </div>
                      </div>

                      <div className="tcard__foot">
                        {canEdit ? (
                          ap === 'pending' || ap === 'rejected' ? (
                            <>
                              <button
                                type="button"
                                className="btn btn--green btn--sm"
                                disabled={moderatingId === t._id}
                                onClick={() => approveThreat(t)}
                              >
                                <Icon name="check" size={14} /> Accept
                              </button>
                              {ap === 'pending' && (
                                <button
                                  type="button"
                                  className="btn btn--ghost btn--sm"
                                  disabled={moderatingId === t._id}
                                  onClick={() => rejectThreat(t)}
                                >
                                  Hide
                                </button>
                              )}
                              <div style={{ flex: 1 }} />
                              <button className="mini-btn" onClick={() => setDetailThreat(t)} aria-label="Details">
                                <Icon name="eye" />
                              </button>
                              <button className="mini-btn danger" onClick={() => setToDelete(t)} aria-label="Delete">
                                <Icon name="trash" />
                              </button>
                            </>
                          ) : (
                            <>
                              <span className="chip tcard__mod-chip--auto">
                                {ap === 'auto_approved' ? 'Auto-Confirmed' : 'Accepted & Live'}
                              </span>
                              <div style={{ flex: 1 }} />
                              <button
                                type="button"
                                className="btn btn--ghost btn--sm"
                                disabled={moderatingId === t._id}
                                onClick={() => rejectThreat(t)}
                              >
                                Hide
                              </button>
                              <button className="mini-btn" onClick={() => setDetailThreat(t)} aria-label="Details">
                                <Icon name="eye" />
                              </button>
                              <button className="mini-btn danger" onClick={() => setToDelete(t)} aria-label="Delete">
                                <Icon name="trash" />
                              </button>
                            </>
                          )
                        ) : (
                          <>
                            <span className="chip">{ap}</span>
                            <div style={{ flex: 1 }} />
                            <button className="mini-btn" onClick={() => setDetailThreat(t)} aria-label="Details">
                              <Icon name="eye" />
                            </button>
                          </>
                        )}
                      </div>
                    </article>
                  );
                })}
                </div>
                <Pagination page={safeMobilePage} total={mobileList.length} onChange={setMobilePage} />
              </>
            )}
          </section>

          {/* ── SECTION 2: ADMIN PUBLISHED THREATS ── */}
          <section className="tsection">
            <div className="tsection__head">
              <div className="tsection__title">
                <span className="tsection__ico">
                  <Icon name="shield" size={17} />
                </span>
                <div>
                  <h2>Admin Published Threats</h2>
                  <p>Official alerts created directly by Ceylon Path administrators</p>
                </div>
              </div>
              <span className="tsection__count">{adminList.length} alerts</span>
            </div>

            {adminList.length === 0 ? (
              <div className="card">
                <Empty
                  icon="shield"
                  title={threats.length ? 'No admin threats match your filters' : 'No admin threats reported yet'}
                  text={threats.length ? 'Try a different filter or search term.' : 'Report a hazard and it will appear instantly on the mobile app.'}
                  action={
                    <button className="btn btn--yellow" onClick={openNew}>
                      <Icon name="plus" /> Add Threat
                    </button>
                  }
                />
              </div>
            ) : (
              <>
                <div className="threat-grid">
                  {pagedAdmin.map((t, i) => {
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
                      <div className="tcard__body" style={{ cursor: 'pointer' }} onClick={() => setDetailThreat(t)}>
                        <div className="tcard__type" style={{ color: tt.color }}>
                          <Icon name={t.type} /> {tt.label}
                        </div>
                        <h3>{t.title}</h3>
                        {t.description && <p>{t.description}</p>}
                        <div className="tcard__meta">
                          <div className="loc">
                            <Icon name="pin" />
                            <span>{shortPlace(t.address) || `${t.lat?.toFixed(3)}, ${t.lng?.toFixed(3)}`}</span>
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
                            <button className="mini-btn" onClick={() => setDetailThreat(t)} aria-label="Details" title="View info">
                              <Icon name="eye" />
                            </button>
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
                            <button className="mini-btn" onClick={() => setDetailThreat(t)} aria-label="View Details" title="View details" id={`threat-view-${t._id}`}>
                              <Icon name="eye" />
                            </button>
                          </>
                        )}
                      </div>
                    </article>
                  );
                })}
                </div>
                <Pagination page={safeAdminPage} total={adminList.length} onChange={setAdminPage} />
              </>
            )}
          </section>
        </>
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

      {detailThreat &&
        createPortal(
          <div
            className="modal-overlay dialog-wrap"
            style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'grid', placeItems: 'center', padding: 20 }}
            onMouseDown={(e) => e.target === e.currentTarget && setDetailThreat(null)}
          >
            <div className="dialog musers-modal" role="dialog" aria-modal="true" style={{ maxWidth: 500 }}>
            <div className="musers-modal__head">
              <h3>{detailThreat.title}</h3>
              <button type="button" className="icon-btn" onClick={() => setDetailThreat(null)}>
                <Icon name="close" size={18} />
              </button>
            </div>
            <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <SeverityChip severity={detailThreat.severity} />
              <span className="chip" style={{ background: 'var(--green-50)', color: 'var(--green-700)' }}>
                {isMobileReport(detailThreat) ? 'Mobile User Report' : 'Admin Published'}
              </span>
              {(detailThreat.autoApproved || getApproval(detailThreat) === 'auto_approved') && (
                <span className="chip tcard__mod-chip--auto">Auto-Confirmed (3+ within 1km)</span>
              )}
            </div>
            {detailThreat.description && (
              <p className="musers-modal__desc" style={{ marginTop: 12 }}>
                {detailThreat.description}
              </p>
            )}
            <div className="tdetail-box">
              <div>
                <small>Location</small>
                <b>{detailThreat.address || `${detailThreat.lat?.toFixed(4)}, ${detailThreat.lng?.toFixed(4)}`}</b>
              </div>
              <div>
                <small>Reported By</small>
                <b>
                  {isMobileReport(detailThreat) ? getReporterName(detailThreat) : 'Ceylon Path Admin'}
                </b>
              </div>
              {Array.isArray(detailThreat.reporters) && detailThreat.reporters.length > 0 && (
                <div>
                  <small>Crowd Reports ({detailThreat.reporters.length} within 1 km)</small>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                    {detailThreat.reporters.map((r, idx) => (
                      <span key={idx} className="musers-handle">
                        {formatReporterChip(r)}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
            {canEdit && (
              <div className="musers-modal__foot">
                {getApproval(detailThreat) !== 'approved' && getApproval(detailThreat) !== 'auto_approved' && (
                  <button
                    type="button"
                    className="btn btn--green"
                    disabled={moderatingId === detailThreat._id}
                    onClick={() => approveThreat(detailThreat)}
                  >
                    Accept &amp; Publish
                  </button>
                )}
                {getApproval(detailThreat) !== 'rejected' && (
                  <button
                    type="button"
                    className="btn btn--ghost"
                    disabled={moderatingId === detailThreat._id}
                    onClick={() => rejectThreat(detailThreat)}
                  >
                    Hide / Reject
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn--danger"
                  onClick={() => {
                    const target = detailThreat;
                    setDetailThreat(null);
                    setToDelete(target);
                  }}
                >
                  Delete
                </button>
              </div>
            )}
            </div>
          </div>,
          document.body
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
