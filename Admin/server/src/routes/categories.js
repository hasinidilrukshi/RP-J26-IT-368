import { Router } from 'express';
import Category from '../models/Category.js';
import { protect, requirePermission } from '../middleware/auth.js';
import { upload, toPublicPath, removeUpload, parseBody } from '../middleware/upload.js';
import { emit } from '../realtime.js';

const router = Router();

const toBool = (v, fallback = true) => {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'string') return ['true', '1', 'yes', 'on'].includes(v.toLowerCase());
  return fallback;
};

const toSlug = (str) =>
  String(str || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

// GET /api/categories (Public for Flutter mobile app & Admin dashboard)
router.get('/', async (req, res) => {
  const { q, activeOnly } = req.query;
  const filter = {};
  if (activeOnly === 'true') filter.isActive = true;
  if (q && String(q).trim()) {
    const regex = new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { subtitle: regex }, { slug: regex }];
  }

  const items = await Category.find(filter).sort({ displayOrder: 1, createdAt: 1 });
  res.json({ items, total: items.length });
});

// GET /api/categories/:id
router.get('/:id', async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) return res.status(404).json({ message: 'Category not found' });
  res.json(category);
});

// POST /api/categories
router.post('/', protect, requirePermission('hotels', 'edit'), upload.single('image'), async (req, res) => {
  const body = parseBody(req);
  const { name, subtitle, imageUrl, bgColor, textColor, displayOrder, isActive } = body;

  if (!name?.trim() || !subtitle?.trim()) {
    return res.status(400).json({ message: 'Category name and subtitle are required' });
  }

  const slug = toSlug(name);
  const exists = await Category.findOne({ $or: [{ slug }, { name: name.trim() }] });
  if (exists) {
    return res.status(409).json({ message: 'A category with this name already exists' });
  }

  const image = req.file ? toPublicPath(req.file) : (imageUrl || '').trim();

  const category = await Category.create({
    name: name.trim(),
    slug,
    subtitle: subtitle.trim(),
    image,
    bgColor: (bgColor || '#E1EFEA').trim(),
    textColor: (textColor || '#164A3E').trim(),
    displayOrder: Number(displayOrder) || 0,
    isActive: isActive !== undefined ? toBool(isActive, true) : true,
    createdBy: req.admin._id,
  });

  emit('category:created', category);
  res.status(201).json(category);
});

// PUT /api/categories/:id
router.put('/:id', protect, requirePermission('hotels', 'edit'), upload.single('image'), async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) return res.status(404).json({ message: 'Category not found' });

  const body = parseBody(req);
  const { name, subtitle, imageUrl, removeImage, bgColor, textColor, displayOrder, isActive } = body;

  if (name !== undefined && name.trim()) {
    const newSlug = toSlug(name);
    const conflict = await Category.exists({
      _id: { $ne: category._id },
      $or: [{ slug: newSlug }, { name: name.trim() }],
    });
    if (conflict) return res.status(409).json({ message: 'Another category already uses this name' });
    category.name = name.trim();
    category.slug = newSlug;
  }
  if (subtitle !== undefined) category.subtitle = subtitle.trim();
  if (bgColor !== undefined) category.bgColor = bgColor.trim();
  if (textColor !== undefined) category.textColor = textColor.trim();
  if (displayOrder !== undefined) category.displayOrder = Number(displayOrder) || 0;
  if (isActive !== undefined) category.isActive = toBool(isActive, category.isActive);

  if (req.file) {
    removeUpload(category.image);
    category.image = toPublicPath(req.file);
  } else if (toBool(removeImage, false)) {
    removeUpload(category.image);
    category.image = '';
  } else if (imageUrl !== undefined && imageUrl.trim() !== category.image) {
    category.image = imageUrl.trim();
  }

  await category.save();
  emit('category:updated', category);
  res.json(category);
});

// PATCH /api/categories/:id/toggle
router.patch('/:id/toggle', protect, requirePermission('hotels', 'edit'), async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) return res.status(404).json({ message: 'Category not found' });

  const nextActive = req.body?.isActive !== undefined ? Boolean(req.body.isActive) : !category.isActive;
  category.isActive = nextActive;
  await category.save();

  emit('category:updated', category);
  res.json(category);
});

// DELETE /api/categories/:id
router.delete('/:id', protect, requirePermission('hotels', 'edit'), async (req, res) => {
  const category = await Category.findByIdAndDelete(req.params.id);
  if (!category) return res.status(404).json({ message: 'Category not found' });

  removeUpload(category.image);
  emit('category:deleted', { _id: category._id });
  res.json({ _id: category._id, message: 'Category deleted successfully' });
});

export default router;
