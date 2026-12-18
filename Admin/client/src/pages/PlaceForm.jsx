import { useState } from 'react';
import toast from 'react-hot-toast';
import { Drawer } from '../components/ui';
import api, { assetUrl, toFormData } from '../api/client';

const CATEGORIES = [
  'OLD TOWN',
  'ROCK FORT',
  'CULTURE',
  'HILL COUNTRY',
  'COAST',
  'WILDLIFE',
  'BEACH',
  'HERITAGE',
  'NATURE',
];

const MONTHS = [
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

export default function PlaceForm({ place, onClose, onSaved }) {
  const isEdit = Boolean(place?._id);
  const [name, setName] = useState(place?.name || '');
  const [category, setCategory] = useState(place?.category || 'CULTURE');
  const [region, setRegion] = useState(place?.region || '');
  const [tagline, setTagline] = useState(place?.tagline || '');
  const [description, setDescription] = useState(place?.description || '');
  const [imageUrl, setImageUrl] = useState(place?.image || '');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(place?.image ? assetUrl(place.image) : '');
  const [showOnHome, setShowOnHome] = useState(Boolean(place?.showOnHome));
  const [isMonthlyPick, setIsMonthlyPick] = useState(place ? Boolean(place.isMonthlyPick) : true);
  const [featuredMonth, setFeaturedMonth] = useState(place?.featuredMonth || 'December');
  const [displayOrder, setDisplayOrder] = useState(place?.displayOrder ?? 0);
  const [isActive, setIsActive] = useState(place ? place.isActive !== false : true);
  const [saving, setSaving] = useState(false);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim() || !region.trim()) {
      return toast.error('Place name and region/district are required');
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        category,
        region: region.trim(),
        tagline: tagline.trim(),
        description: description.trim(),
        imageUrl: imageFile ? '' : imageUrl.trim(),
        showOnHome,
        isMonthlyPick,
        featuredMonth,
        displayOrder: Number(displayOrder) || 0,
        isActive,
      };

      const body = toFormData(payload, imageFile ? { image: imageFile } : {});
      const { data } = isEdit
        ? await api.put(`/places/${place._id}`, body)
        : await api.post('/places', body);

      toast.success(isEdit ? `Updated ${data.name}` : `Added ${data.name} to mobile app`);
      onSaved(data);
    } catch (err) {
      toast.error(err.message || 'Failed to save place');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer
      icon="pin"
      iconBg="var(--green-50)"
      iconColor="var(--green-700)"
      title={isEdit ? `Edit ${place.name}` : 'Add New Place'}
      subtitle="Synced directly to the Travel Buddy mobile app"
      onClose={onClose}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, width: '100%' }}>
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="place-form" className="btn btn--green" disabled={saving}>
            {saving ? <span className="spinner" /> : isEdit ? 'Save Changes' : 'Add Place'}
          </button>
        </div>
      }
    >
      <form id="place-form" onSubmit={handleSubmit} className="place-form">
        <div className="field">
          <label>Place Cover Photo</label>
          {imagePreview && (
            <div className="place-form__preview">
              <img src={imagePreview} alt={name || 'Preview'} />
            </div>
          )}
          <div className="grid-2" style={{ marginTop: 8 }}>
            <input
              type="file"
              accept="image/*"
              className="input"
              onChange={handleFileChange}
              style={{ padding: 7 }}
            />
            <input
              className="input"
              placeholder="Or paste image URL (https://...)"
              value={imageUrl}
              onChange={(e) => {
                setImageUrl(e.target.value);
                setImageFile(null);
                setImagePreview(e.target.value);
              }}
            />
          </div>
        </div>

        <div className="grid-2">
          <div className="field">
            <label htmlFor="place-name">Place Name *</label>
            <input
              id="place-name"
              className="input"
              placeholder="e.g., Galle Fort"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="place-category">Category Badge *</label>
            <select
              id="place-category"
              className="input"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid-2">
          <div className="field">
            <label htmlFor="place-region">Region / District *</label>
            <input
              id="place-region"
              className="input"
              placeholder="e.g., Southern Province"
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="place-order">Display Order</label>
            <input
              id="place-order"
              type="number"
              className="input"
              value={displayOrder}
              onChange={(e) => setDisplayOrder(e.target.value)}
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="place-tagline">Short Tagline (shown in "More places to visit")</label>
          <input
            id="place-tagline"
            className="input"
            placeholder="e.g., Tea country and scenic trails"
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="place-desc">Description</label>
          <textarea
            id="place-desc"
            className="textarea"
            rows={3}
            placeholder="Brief description for travellers..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div className="place-form__box">
          <h4>Mobile App Placement Controls</h4>

          <label className="place-toggle">
            <input
              type="checkbox"
              checked={showOnHome}
              onChange={(e) => setShowOnHome(e.target.checked)}
            />
            <div>
              <b>Show on Main Home Page</b>
              <small>Pin this place in the main mobile Home screen cards</small>
            </div>
          </label>

          <label className="place-toggle">
            <input
              type="checkbox"
              checked={isMonthlyPick}
              onChange={(e) => setIsMonthlyPick(e.target.checked)}
            />
            <div>
              <b>Monthly Pick (e.g., December Edit)</b>
              <small>Highlight under "This month’s picks" in the mobile app</small>
            </div>
          </label>

          <div className="field" style={{ marginTop: 10, marginBottom: 10 }}>
            <label htmlFor="place-month">Featured Visit Month</label>
            <select
              id="place-month"
              className="input"
              value={featuredMonth}
              onChange={(e) => setFeaturedMonth(e.target.value)}
            >
              {MONTHS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <label className="place-toggle">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
            />
            <div>
              <b>Published &amp; Visible in Mobile App</b>
              <small>Uncheck to hide without deleting</small>
            </div>
          </label>
        </div>
      </form>
    </Drawer>
  );
}
