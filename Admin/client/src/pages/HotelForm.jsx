import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Icon from '../components/Icon';
import { Drawer, Stars } from '../components/ui';
import MapPicker from '../components/MapPicker';
import ImageDrop from '../components/ImageDrop';
import AmenitySelect from '../components/AmenitySelect';
import api, { assetUrl, toFormData } from '../api/client';
import { CURRENCIES } from '../constants';

export default function HotelForm({ hotel, onClose, onSaved }) {
  const editing = Boolean(hotel);
  const [form, setForm] = useState(() => ({
    name: hotel?.name || '',
    description: hotel?.description || '',
    address: hotel?.address || '',
    city: hotel?.city || '',
    stars: hotel?.stars ?? 4,
    pricePerNight: hotel?.pricePerNight ?? 12000,
    currency: hotel?.currency || 'LKR',
    amenities: hotel?.amenities || ['wifi', 'parking'],
    phone: hotel?.contact?.phone || '',
    email: hotel?.contact?.email || '',
    website: hotel?.contact?.website || '',
    isActive: hotel?.isActive ?? true,
  }));
  const [location, setLocation] = useState(hotel ? { lat: hotel.lat, lng: hotel.lng } : null);
  const [existingPhotos, setExistingPhotos] = useState(hotel?.photos || []);
  const [newFiles, setNewFiles] = useState([]);
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }));

  const removeExisting = (p) => setExistingPhotos((list) => list.filter((x) => x !== p));
  const removeNew = (index) => setNewFiles((list) => list.filter((_, i) => i !== index));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error('Please add the hotel name');
    if (!location) return toast.error('Pick the hotel location on the map');

    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      address: form.address.trim(),
      city: form.city.trim(),
      stars: Number(form.stars),
      pricePerNight: Number(form.pricePerNight) || 0,
      currency: form.currency,
      amenities: form.amenities,
      contact: {
        phone: form.phone.trim(),
        email: form.email.trim(),
        website: form.website.trim(),
      },
      isActive: Boolean(form.isActive),
      lat: location.lat,
      lng: location.lng,
      keepPhotos: existingPhotos,
    };

    setBusy(true);
    try {
      const body = toFormData(payload, { photos: newFiles });
      const { data } = editing ? await api.put(`/hotels/${hotel._id}`, body) : await api.post('/hotels', body);
      toast.success(editing ? 'Hotel updated successfully' : 'Hotel added for route planning 🏨');
      onSaved(data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Drawer
      icon="hotel"
      iconBg="#e3f3ec"
      iconColor="#107a5c"
      title={editing ? 'Edit Hotel' : 'Add Hotel Recommendation'}
      subtitle="The mobile app's route planner suggests these stays along traveller journeys"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose} id="hotel-cancel">
            Cancel
          </button>
          <button type="submit" form="hotel-form" className="btn btn--green" disabled={busy} id="hotel-save">
            {busy ? <span className="spinner" /> : <><Icon name="hotel" /> {editing ? 'Update Hotel' : 'Save Hotel'}</>}
          </button>
        </>
      }
    >
      <form id="hotel-form" onSubmit={submit}>
        <div className="form-section">
          <div className="form-section__title">Basic information</div>
          <div className="field">
            <label htmlFor="hotel-name">Hotel Name <em>*</em></label>
            <input
              id="hotel-name"
              className="input"
              placeholder="e.g. Grand Serendib Hotel"
              value={form.name}
              onChange={set('name')}
              required
            />
          </div>
          <div className="grid-2">
            <div className="field">
              <label htmlFor="hotel-city">City / Region</label>
              <input
                id="hotel-city"
                className="input"
                placeholder="e.g. Kandy, Ella, Galle"
                value={form.city}
                onChange={set('city')}
              />
            </div>
            <div className="field">
              <label>Star Rating ({form.stars} Stars)</label>
              <div className="star-input" style={{ paddingTop: 4 }}>
                {[1, 2, 3, 4, 5].map((s) => (
                  <button
                    type="button"
                    key={s}
                    className={s <= form.stars ? 'on' : ''}
                    onClick={() => setForm((f) => ({ ...f, stars: s }))}
                    id={`hotel-star-${s}`}
                  >
                    <Icon name="star" size={24} />
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="field">
            <label htmlFor="hotel-desc">Description</label>
            <textarea
              id="hotel-desc"
              className="textarea"
              placeholder="Highlight rooms, scenic views, nearby landmarks for tourists..."
              value={form.description}
              onChange={set('description')}
            />
          </div>
        </div>

        <div className="form-section">
          <div className="form-section__title">Location (Used for Route Planner)</div>
          <MapPicker
            value={location}
            onChange={setLocation}
            onAddress={(a) => {
              if (a) {
                setForm((f) => ({
                  ...f,
                  address: a,
                  city: f.city || a.split(',')[1]?.trim() || '',
                }));
              }
            }}
            color="#107a5c"
            icon="hotel"
          />
          <div className="field" style={{ marginTop: 14 }}>
            <label htmlFor="hotel-address">Full Address</label>
            <input
              id="hotel-address"
              className="input"
              value={form.address}
              onChange={set('address')}
              placeholder="Auto-filled from map or enter street address"
            />
          </div>
        </div>

        <div className="form-section">
          <div className="form-section__title">Pricing & Amenities</div>
          <div className="grid-2">
            <div className="field">
              <label htmlFor="hotel-price">Price Per Night</label>
              <input
                id="hotel-price"
                type="number"
                min="0"
                className="input"
                value={form.pricePerNight}
                onChange={set('pricePerNight')}
              />
            </div>
            <div className="field">
              <label htmlFor="hotel-currency">Currency</label>
              <select id="hotel-currency" className="select" style={{ width: '100%' }} value={form.currency} onChange={set('currency')}>
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <label>Amenities (Multi-select Dropdown)</label>
            <AmenitySelect
              value={form.amenities}
              onChange={(a) => setForm((f) => ({ ...f, amenities: a }))}
            />
          </div>
        </div>

        <div className="form-section">
          <div className="form-section__title">Contact & Status</div>
          <div className="grid-3">
            <div className="field">
              <label htmlFor="hotel-phone">Phone</label>
              <input id="hotel-phone" className="input" placeholder="+94 11 234 5678" value={form.phone} onChange={set('phone')} />
            </div>
            <div className="field">
              <label htmlFor="hotel-email">Email</label>
              <input id="hotel-email" className="input" type="email" placeholder="stay@hotel.com" value={form.email} onChange={set('email')} />
            </div>
            <div className="field">
              <label htmlFor="hotel-web">Website</label>
              <input id="hotel-web" className="input" placeholder="https://..." value={form.website} onChange={set('website')} />
            </div>
          </div>

          <div className="field">
            <label>Visibility in Route Planner</label>
            <div className="seg">
              <button
                type="button"
                className={form.isActive ? 'on' : ''}
                onClick={() => setForm((f) => ({ ...f, isActive: true }))}
                id="hotel-active"
              >
                <Icon name="check" size={14} /> Active (Recommend)
              </button>
              <button
                type="button"
                className={!form.isActive ? 'on gray' : ''}
                onClick={() => setForm((f) => ({ ...f, isActive: false }))}
                id="hotel-inactive"
              >
                <Icon name="close" size={14} /> Paused
              </button>
            </div>
          </div>
        </div>

        <div className="form-section" style={{ marginBottom: 0 }}>
          <div className="form-section__title">Hotel Photos ({existingPhotos.length + newFiles.length}/10)</div>
          <ImageDrop
            multiple
            onFiles={(files) => setNewFiles((prev) => [...prev, ...files].slice(0, 10 - existingPhotos.length))}
            hint="Upload multiple photos (up to 10 photos total)"
            id="hotel-photo-drop"
          />

          {(existingPhotos.length > 0 || newFiles.length > 0) && (
            <div className="thumbs">
              {existingPhotos.map((p, i) => (
                <div key={p} className="thumb">
                  <img src={assetUrl(p)} alt="Existing" />
                  {i === 0 && <span className="cover">Cover</span>}
                  <button type="button" onClick={() => removeExisting(p)} title="Remove photo">
                    <Icon name="close" />
                  </button>
                </div>
              ))}
              {newFiles.map((f, i) => {
                const url = URL.createObjectURL(f);
                return (
                  <div key={i} className="thumb">
                    <img src={url} alt="Upload" />
                    <span className="new">New</span>
                    <button type="button" onClick={() => removeNew(i)} title="Remove photo">
                      <Icon name="close" />
                    </button>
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
