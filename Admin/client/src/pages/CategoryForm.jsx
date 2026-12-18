import { useState } from 'react';
import toast from 'react-hot-toast';
import { Drawer } from '../components/ui';
import api, { assetUrl, toFormData } from '../api/client';

const COLOR_PRESETS = [
  { label: 'Sunny Peach', bg: '#FFE8C8', text: '#6A3D0A' },
  { label: 'Cool Mint', bg: '#E1EFEA', text: '#164A3E' },
  { label: 'Sand Stone', bg: '#EFE5DC', text: '#593A23' },
  { label: 'Wild Sage', bg: '#E5EEDB', text: '#2E4A1E' },
  { label: 'Culture Rose', bg: '#F6DFEA', text: '#7B224B' },
  { label: 'Tropical Teal', bg: '#DFF0EB', text: '#154C3F' },
];

export default function CategoryForm({ category, onClose, onSaved }) {
  const isEdit = Boolean(category?._id);
  const [name, setName] = useState(category?.name || '');
  const [subtitle, setSubtitle] = useState(category?.subtitle || '');
  const [imageUrl, setImageUrl] = useState(category?.image || '');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(category?.image ? assetUrl(category.image) : '');
  const [bgColor, setBgColor] = useState(category?.bgColor || '#E1EFEA');
  const [textColor, setTextColor] = useState(category?.textColor || '#164A3E');
  const [displayOrder, setDisplayOrder] = useState(category?.displayOrder ?? 0);
  const [isActive, setIsActive] = useState(category ? category.isActive !== false : true);
  const [saving, setSaving] = useState(false);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim() || !subtitle.trim()) {
      return toast.error('Category name and subtitle are required');
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        subtitle: subtitle.trim(),
        imageUrl: imageFile ? '' : imageUrl.trim(),
        bgColor,
        textColor,
        displayOrder: Number(displayOrder) || 0,
        isActive,
      };
      const body = toFormData(payload, imageFile ? { image: imageFile } : {});
      const { data } = isEdit
        ? await api.put(`/categories/${category._id}`, body)
        : await api.post('/categories', body);

      toast.success(isEdit ? `Updated "${data.name}"` : `Added "${data.name}" category`);
      onSaved(data);
    } catch (err) {
      toast.error(err.message || 'Failed to save category');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer
      icon="grid"
      iconBg="var(--green-50)"
      iconColor="var(--green-700)"
      title={isEdit ? `Edit ${category.name}` : 'Add Explore Category'}
      subtitle="Shown in the mobile app's Explore by category grid"
      onClose={onClose}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, width: '100%' }}>
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="category-form" className="btn btn--green" disabled={saving}>
            {saving ? <span className="spinner" /> : isEdit ? 'Save Changes' : 'Add Category'}
          </button>
        </div>
      }
    >
      <form id="category-form" onSubmit={handleSubmit}>
        {/* Live Mobile Card Preview */}
        <div className="field">
          <label>Mobile App Card Preview</label>
          <div className="cat-preview-wrap">
            <div className="cat-preview" style={{ background: bgColor, color: textColor }}>
              <div className="cat-preview__img">
                {imagePreview ? <img src={imagePreview} alt={name || 'Preview'} /> : <div className="cat-preview__ph" />}
              </div>
              <div className="cat-preview__body">
                <div className="cat-preview__top">
                  <b>{name || 'Category Name'}</b>
                  <span>↗</span>
                </div>
                <small>{subtitle || 'Short subtitle'}</small>
              </div>
            </div>
          </div>
        </div>

        <div className="grid-2">
          <div className="field">
            <label htmlFor="cat-name">Category Name *</label>
            <input
              id="cat-name"
              className="input"
              placeholder="e.g., Sunny"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="cat-sub">Subtitle *</label>
            <input
              id="cat-sub"
              className="input"
              placeholder="e.g., Beaches"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="field">
          <label>Cover Photo (Upload or Image URL)</label>
          <div className="grid-2">
            <input
              type="file"
              accept="image/*"
              className="input"
              onChange={handleFileChange}
              style={{ padding: 7 }}
            />
            <input
              className="input"
              placeholder="https://images.unsplash.com/..."
              value={imageUrl}
              onChange={(e) => {
                setImageUrl(e.target.value);
                setImageFile(null);
                setImagePreview(e.target.value);
              }}
            />
          </div>
        </div>

        <div className="field">
          <label>Card Color Theme</label>
          <div className="cat-swatches">
            {COLOR_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                className={`cat-swatch ${bgColor.toLowerCase() === preset.bg.toLowerCase() ? 'is-active' : ''}`}
                style={{ background: preset.bg, color: preset.text }}
                onClick={() => {
                  setBgColor(preset.bg);
                  setTextColor(preset.text);
                }}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <div className="grid-2" style={{ marginTop: 10 }}>
            <div>
              <small style={{ display: 'block', marginBottom: 4, color: 'var(--ink-500)' }}>Background Tint</small>
              <input
                type="color"
                className="input"
                value={bgColor}
                onChange={(e) => setBgColor(e.target.value)}
                style={{ height: 38, padding: 4 }}
              />
            </div>
            <div>
              <small style={{ display: 'block', marginBottom: 4, color: 'var(--ink-500)' }}>Text Accent</small>
              <input
                type="color"
                className="input"
                value={textColor}
                onChange={(e) => setTextColor(e.target.value)}
                style={{ height: 38, padding: 4 }}
              />
            </div>
          </div>
        </div>

        <div className="grid-2">
          <div className="field">
            <label htmlFor="cat-order">Display Order</label>
            <input
              id="cat-order"
              type="number"
              className="input"
              value={displayOrder}
              onChange={(e) => setDisplayOrder(e.target.value)}
            />
          </div>
          <div className="field" style={{ display: 'flex', alignItems: 'flex-end' }}>
            <label className="place-toggle" style={{ paddingBottom: 8 }}>
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              <div>
                <b>Visible in Mobile App</b>
                <small>Show in Explore by category</small>
              </div>
            </label>
          </div>
        </div>
      </form>
    </Drawer>
  );
}
