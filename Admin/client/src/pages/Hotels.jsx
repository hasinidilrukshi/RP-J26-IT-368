import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import Icon from '../components/Icon';
import { ConfirmDialog, Empty, Stars } from '../components/ui';
import HotelForm from './HotelForm';
import api, { assetUrl } from '../api/client';
import { useData } from '../context/DataContext';
import { AMENITIES, fmtMoney, shortPlace } from '../constants';
import { useAuth } from '../context/AuthContext';

export default function Hotels() {
  const { hotels, loading, putHotel, dropHotel } = useData();
  const { isSuperAdmin, can } = useAuth();
  const canEdit = isSuperAdmin || can('hotels', 'edit');
  const [params, setParams] = useSearchParams();
  const [starFilter, setStarFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedAmenity, setSelectedAmenity] = useState('');
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const q = (params.get('q') || '').toLowerCase();
  const editId = params.get('edit');
  const creating = params.get('new') === '1';
  const editing = editId ? hotels.find((h) => h._id === editId) : null;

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

  const list = useMemo(() => {
    return hotels
      .filter((h) => {
        if (statusFilter === 'active') return h.isActive;
        if (statusFilter === 'paused') return !h.isActive;
        return true;
      })
      .filter((h) => !starFilter || h.stars >= Number(starFilter))
      .filter((h) => !selectedAmenity || h.amenities?.includes(selectedAmenity))
      .filter((h) => !q || `${h.name} ${h.city} ${h.address} ${h.description}`.toLowerCase().includes(q));
  }, [hotels, statusFilter, starFilter, selectedAmenity, q]);

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await api.delete(`/hotels/${toDelete._id}`);
      dropHotel(toDelete._id);
      toast.success('Hotel removed');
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
          <h1>Hotels & Accommodations</h1>
          <p>Curate stay recommendations that the mobile app route planner suggests to tourists.</p>
        </div>
        {canEdit ? (
          <button className="btn btn--yellow" onClick={openNew} id="hotels-add">
            <Icon name="plus" /> Add Hotel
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
        <select
          className="select"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          id="hotels-filter-status"
        >
          <option value="all">All statuses ({hotels.length})</option>
          <option value="active">Active only ({hotels.filter((h) => h.isActive).length})</option>
          <option value="paused">Paused ({hotels.filter((h) => !h.isActive).length})</option>
        </select>

        <select
          className="select"
          value={starFilter}
          onChange={(e) => setStarFilter(e.target.value)}
          id="hotels-filter-stars"
        >
          <option value="">All star ratings</option>
          <option value="5">5 Stars only</option>
          <option value="4">4+ Stars</option>
          <option value="3">3+ Stars</option>
        </select>

        <select
          className="select"
          value={selectedAmenity}
          onChange={(e) => setSelectedAmenity(e.target.value)}
          id="hotels-filter-amenity"
        >
          <option value="">Filter by amenity</option>
          {Object.entries(AMENITIES).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>

        <div className="toolbar__spacer" />
      </div>

      {loading ? (
        <div className="hotel-grid">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="skeleton" style={{ height: 280, borderRadius: 18 }} />
          ))}
        </div>
      ) : list.length === 0 ? (
        <div className="card">
          <Empty
            icon="hotel"
            title={hotels.length ? 'No hotels match your filters' : 'No hotels added yet'}
            text={
              hotels.length
                ? 'Try broadening your search or clear filters.'
                : 'Add hotels near popular attractions and routes so your app can guide travellers where to stay.'
            }
            action={
              <button className="btn btn--yellow" onClick={openNew}>
                <Icon name="plus" /> Add Hotel
              </button>
            }
          />
        </div>
      ) : (
        <div className="hotel-grid">
          {list.map((h, i) => (
            <article
              className={`hcard ${!h.isActive ? 'inactive' : ''}`}
              key={h._id}
              style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }}
            >
              <div className="dest__img">
                {h.photos?.[0] ? (
                  <img src={assetUrl(h.photos[0])} alt={h.name} loading="lazy" />
                ) : (
                  <div className="ph">
                    <Icon name="hotel" />
                  </div>
                )}
                <span className="dest__price">{fmtMoney(h.pricePerNight, h.currency)} / night</span>
                {h.photos?.length > 1 && (
                  <span className="hcard__count">
                    <Icon name="image" /> {h.photos.length}
                  </span>
                )}
              </div>

              <div className="hcard__body">
                <div className="hcard__title">
                  <h3>{h.name}</h3>
                  <Stars value={h.stars} size={12} />
                </div>

                <div className="loc">
                  <Icon name="pin" />
                  <span>{h.city || shortPlace(h.address) || 'Unknown location'}</span>
                </div>

                {h.amenities?.length > 0 && (
                  <div className="amen-row" style={{ marginTop: 6 }}>
                    {h.amenities.slice(0, 3).map((a) => (
                      <span className="amen-pill" key={a}>
                        <Icon name={a} size={11} /> {AMENITIES[a]}
                      </span>
                    ))}
                    {h.amenities.length > 3 && (
                      <span className="amen-pill">+{h.amenities.length - 3}</span>
                    )}
                  </div>
                )}

                <div className="hcard__foot">
                  <span className="hcard__price">
                    {h.isActive ? (
                      <span style={{ color: 'var(--green-600)', fontSize: 11, fontWeight: 700 }}>● Active in app</span>
                    ) : (
                      <span style={{ color: 'var(--ink-400)', fontSize: 11, fontWeight: 600 }}>Paused</span>
                    )}
                  </span>
                  {canEdit ? (
                    <>
                      <button className="mini-btn" onClick={() => openEdit(h._id)} title="Edit Hotel" id={`hotel-edit-${h._id}`}>
                        <Icon name="edit" />
                      </button>
                      <button className="mini-btn danger" onClick={() => setToDelete(h)} title="Delete Hotel" id={`hotel-delete-${h._id}`}>
                        <Icon name="trash" />
                      </button>
                    </>
                  ) : (
                    <button className="mini-btn" onClick={() => openEdit(h._id)} title="View Hotel Details" id={`hotel-view-${h._id}`}>
                      <Icon name="eye" />
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {(creating || editing) && (
        <HotelForm
          key={editing?._id || 'new'}
          hotel={editing}
          onClose={closeForm}
          onSaved={(h) => {
            putHotel(h);
            closeForm();
          }}
        />
      )}

      {toDelete && (
        <ConfirmDialog
          title="Delete this hotel?"
          text={`“${toDelete.name}” will be removed and no longer suggested in the route planner.`}
          busy={deleting}
          onConfirm={confirmDelete}
          onCancel={() => setToDelete(null)}
        />
      )}
    </>
  );
}
