import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import Icon from '../components/Icon';
import { Drawer } from '../components/ui';
import MapPicker from '../components/MapPicker';
import ImageDrop from '../components/ImageDrop';
import api, { assetUrl, toFormData } from '../api/client';
import { SEVERITIES, THREAT_TYPES, fmtRadius } from '../constants';

const toLocalInput = (d) => {
  if (!d) return '';
  const date = new Date(d);
  const off = date.getTimezoneOffset();
  return new Date(date.getTime() - off * 60000).toISOString().slice(0, 16);
};

const EXPIRY_PRESETS = [
  { label: '6h', hours: 6 },
  { label: '24h', hours: 24 },
  { label: '3 days', hours: 72 },
  { label: '1 week', hours: 168 },
  { label: 'No expiry', hours: 0 },
];

export default function ThreatForm({ threat, onClose, onSaved }) {
  const editing = Boolean(threat);
  const [form, setForm] = useState(() => ({
    title: threat?.title || '',
    type: threat?.type || 'landslide',
    severity: threat?.severity || 'medium',
    description: threat?.description || '',
    address: threat?.address || '',
    radius: threat?.radius ?? 500,
    status: threat?.status || 'active',
    startAt: toLocalInput(threat?.startAt || new Date()),
    expiresAt: toLocalInput(threat?.expiresAt),
  }));
  const [location, setLocation] = useState(threat ? { lat: threat.lat, lng: threat.lng } : null);
  const [file, setFile] = useState(null);
  const [existing, setExisting] = useState(threat?.image || '');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }));
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : assetUrl(existing)), [file, existing]);
  useEffect(() => () => file && URL.revokeObjectURL(preview), [file, preview]);

  const sevColor = SEVERITIES[form.severity].color;

  const setExpiryPreset = (hours) => {
    if (!hours) return setForm((f) => ({ ...f, expiresAt: '' }));
    const start = form.startAt ? new Date(form.startAt) : new Date();
    setForm((f) => ({ ...f, expiresAt: toLocalInput(new Date(start.getTime() + hours * 3600000)) }));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return toast.error('Please add a title');
    if (!location) return toast.error('Pick the threat location on the map');
    if (form.expiresAt && form.startAt && new Date(form.expiresAt) <= new Date(form.startAt))
      return toast.error('Expiry must be after the start time');

    const payload = {
      ...form,
      title: form.title.trim(),
      radius: Number(form.radius),
      lat: location.lat,
      lng: location.lng,
      startAt: form.startAt ? new Date(form.startAt).toISOString() : null,
      expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null,
      removeImage: editing && !existing && !file,
    };

    setBusy(true);
    try {
      const body = toFormData(payload, { image: file });
      const { data } = editing ? await api.put(`/threats/${threat._id}`, body) : await api.post('/threats', body);
      toast.success(editing ? 'Threat updated & synced to app' : 'Threat published to the mobile app 🚨');
      onSaved(data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Drawer
      icon="alert"
      iconBg="#fde8e8"
      iconColor="#e5484d"
      title={editing ? 'Edit threat' : 'Report a new threat'}
      subtitle="Travellers near this area get alerted instantly on the app"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose} id="threat-cancel">
            Cancel
          </button>
          <button type="submit" form="threat-form" className="btn btn--green" disabled={busy} id="threat-save">
            {busy ? <span className="spinner" /> : <><Icon name="radio" /> {editing ? 'Save & broadcast' : 'Publish threat'}</>}
          </button>
        </>
      }
    >
      <form id="threat-form" onSubmit={submit}>
        <div className="form-section">
          <div className="form-section__title">Threat type</div>
          <div className="type-grid">
            {Object.entries(THREAT_TYPES).map(([key, t]) => (
              <button
                type="button"
                key={key}
                className={`type-opt ${form.type === key ? 'on' : ''}`}
                onClick={() => set('type')(key)}
                id={`threat-type-${key}`}
              >
                <span style={{ background: t.bg, color: t.color }}>
                  <Icon name={key} />
                </span>
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="form-section">
          <div className="form-section__title">Details</div>
          <div className="field">
            <label htmlFor="threat-title">
              Title <em>*</em>
            </label>
            <input
              id="threat-title"
              className="input"
              placeholder="e.g. Landslide blocking Ella – Wellawaya road"
              value={form.title}
              onChange={set('title')}
              maxLength={120}
            />
          </div>
          <div className="field">
            <label htmlFor="threat-desc">Description</label>
            <textarea
              id="threat-desc"
              className="textarea"
              placeholder="What happened, what should travellers do, alternative routes…"
              value={form.description}
              onChange={set('description')}
            />
          </div>
          <div className="field">
            <label>Severity level</label>
            <div className="sev-picker">
              {Object.entries(SEVERITIES).map(([key, s]) => (
                <button
                  type="button"
                  key={key}
                  className={`sev-opt ${form.severity === key ? 'on' : ''}`}
                  style={{ '--c': s.color }}
                  onClick={() => set('severity')(key)}
                  id={`threat-sev-${key}`}
                >
                  <i /> {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="form-section">
          <div className="form-section__title">Location & affected area</div>
          <MapPicker
            value={location}
            onChange={setLocation}
            onAddress={(a) => a && setForm((f) => ({ ...f, address: a }))}
            radius={Number(form.radius)}
            color={sevColor}
            icon={form.type}
          />
          <div className="grid-2" style={{ marginTop: 14 }}>
            <div className="field">
              <label htmlFor="threat-address">Address / area name</label>
              <input id="threat-address" className="input" value={form.address} onChange={set('address')} placeholder="Auto-filled from the map" />
            </div>
            <div className="field">
              <label htmlFor="threat-radius">Affected radius</label>
              <div className="range">
                <input
                  id="threat-radius"
                  type="range"
                  min="50"
                  max="20000"
                  step="50"
                  value={form.radius}
                  onChange={set('radius')}
                  style={{ accentColor: sevColor }}
                />
                <output>{fmtRadius(Number(form.radius))}</output>
              </div>
            </div>
          </div>
        </div>

        <div className="form-section">
          <div className="form-section__title">Schedule</div>
          <div className="grid-2">
            <div className="field">
              <label htmlFor="threat-start">Starts</label>
              <input id="threat-start" type="datetime-local" className="input" value={form.startAt} onChange={set('startAt')} />
            </div>
            <div className="field">
              <label htmlFor="threat-expiry">Expires</label>
              <input id="threat-expiry" type="datetime-local" className="input" value={form.expiresAt} onChange={set('expiresAt')} />
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {EXPIRY_PRESETS.map((p) => (
                  <button type="button" key={p.label} className="btn btn--ghost btn--sm" style={{ height: 26, padding: '0 10px', fontSize: 11 }} onClick={() => setExpiryPreset(p.hours)}>
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="field">
            <label>Status</label>
            <div>
              <div className="seg">
                <button type="button" className={form.status === 'active' ? 'on' : ''} onClick={() => set('status')('active')} id="threat-status-active">
                  <Icon name="radio" size={14} /> Active
                </button>
                <button type="button" className={form.status === 'resolved' ? 'on gray' : ''} onClick={() => set('status')('resolved')} id="threat-status-resolved">
                  <Icon name="check" size={14} /> Resolved
                </button>
              </div>
            </div>
            <span className="hint">Resolved or expired threats are hidden from the mobile app automatically.</span>
          </div>
        </div>

        <div className="form-section" style={{ marginBottom: 0 }}>
          <div className="form-section__title">Photo</div>
          {preview ? (
            <div className="single-preview">
              <img src={preview} alt="Threat" />
              <div className="actions">
                <label className="btn btn--ghost btn--sm" style={{ cursor: 'pointer' }}>
                  <Icon name="camera" /> Replace
                  <input type="file" accept="image/*" hidden onChange={(e) => e.target.files[0] && setFile(e.target.files[0])} />
                </label>
                <button
                  type="button"
                  className="btn btn--danger btn--sm"
                  onClick={() => {
                    setFile(null);
                    setExisting('');
                  }}
                >
                  <Icon name="trash" /> Remove
                </button>
              </div>
            </div>
          ) : (
            <ImageDrop onFiles={([f]) => setFile(f)} id="threat-image-drop" />
          )}
        </div>
      </form>
    </Drawer>
  );
}
