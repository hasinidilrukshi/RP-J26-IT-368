import { Router } from 'express';
import Place from '../models/Place.js';
import { protect, requirePermission } from '../middleware/auth.js';
import { upload, toPublicPath, removeUpload, parseBody } from '../middleware/upload.js';
import { emit } from '../realtime.js';

const router = Router();

const toBool = (v, fallback = false) => {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'string') return ['true', '1', 'yes', 'on'].includes(v.toLowerCase());
  return fallback;
};

// GET /api/places  (Public for Flutter mobile app & Admin dashboard)
router.get('/', async (req, res) => {
  const { q, category, month, home, monthlyPick, activeOnly, currentMonthOnly } = req.query;
  const currentMonth = new Date().toLocaleString('en-US', { month: 'long' });
  const filter = {};

  if (activeOnly === 'true') filter.isActive = true;
  if (home === 'true') filter.showOnHome = true;
  if (monthlyPick === 'true') filter.isMonthlyPick = true;
  if (month && month !== 'all') filter.featuredMonth = month;
  if (category && category !== 'all') filter.category = String(category).toUpperCase();
  if (q && String(q).trim()) {
    const regex = new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { region: regex }, { tagline: regex }, { category: regex }];
  }

  let items = await Place.find(filter).sort({ showOnHome: -1, displayOrder: 1, createdAt: -1 });
  if (currentMonthOnly === 'true') {
    items = items.filter(
      (p) => p.isActive !== false && (p.showOnHome || (p.isMonthlyPick && p.featuredMonth === currentMonth))
    );
  }

  const activeItems = items.filter((p) => p.isActive !== false);
  const homePicks = activeItems.filter((p) => p.showOnHome);
  const thisMonthPicks = activeItems.filter((p) => p.isMonthlyPick && p.featuredMonth === currentMonth);
  const morePlaces = activeItems.filter((p) => !p.showOnHome && (!p.isMonthlyPick || p.featuredMonth === currentMonth));

  res.json({
    currentMonth,
    items,
    homePicks,
    thisMonthPicks,
    morePlaces,
    total: items.length,
  });
});

// GET /api/places/:id
router.get('/:id', async (req, res) => {
  const place = await Place.findById(req.params.id);
  if (!place) return res.status(404).json({ message: 'Place not found' });
  res.json(place);
});

// POST /api/places (Admin create)
router.post('/', protect, requirePermission('hotels', 'edit'), upload.single('image'), async (req, res) => {
  const body = parseBody(req);
  const {
    name,
    category,
    region,
    tagline,
    description,
    imageUrl,
    showOnHome,
    isMonthlyPick,
    featuredMonth,
    bestMonths,
    displayOrder,
    isActive,
  } = body;

  if (!name?.trim() || !region?.trim()) {
    return res.status(400).json({ message: 'Place name and region/district are required' });
  }

  const image = req.file ? toPublicPath(req.file) : (imageUrl || '').trim();
  const parsedBestMonths = Array.isArray(bestMonths)
    ? bestMonths
    : typeof bestMonths === 'string' && bestMonths.trim()
      ? bestMonths.split(',').map((m) => m.trim()).filter(Boolean)
      : [featuredMonth || 'December'];

  const place = await Place.create({
    name: name.trim(),
    category: (category || 'CULTURE').trim().toUpperCase(),
    region: region.trim(),
    tagline: (tagline || '').trim(),
    description: (description || '').trim(),
    image,
    showOnHome: toBool(showOnHome, false),
    isMonthlyPick: toBool(isMonthlyPick, false),
    featuredMonth: featuredMonth || 'December',
    bestMonths: parsedBestMonths,
    displayOrder: Number(displayOrder) || 0,
    isActive: isActive !== undefined ? toBool(isActive, true) : true,
    createdBy: req.admin._id,
  });

  emit('place:created', place);
  res.status(201).json(place);
});

// PUT /api/places/:id (Admin update)
router.put('/:id', protect, requirePermission('hotels', 'edit'), upload.single('image'), async (req, res) => {
  const place = await Place.findById(req.params.id);
  if (!place) return res.status(404).json({ message: 'Place not found' });

  const body = parseBody(req);
  const {
    name,
    category,
    region,
    tagline,
    description,
    imageUrl,
    removeImage,
    showOnHome,
    isMonthlyPick,
    featuredMonth,
    bestMonths,
    displayOrder,
    isActive,
  } = body;

  if (name !== undefined) place.name = name.trim();
  if (category !== undefined) place.category = category.trim().toUpperCase();
  if (region !== undefined) place.region = region.trim();
  if (tagline !== undefined) place.tagline = tagline.trim();
  if (description !== undefined) place.description = description.trim();
  if (showOnHome !== undefined) place.showOnHome = toBool(showOnHome, place.showOnHome);
  if (isMonthlyPick !== undefined) place.isMonthlyPick = toBool(isMonthlyPick, place.isMonthlyPick);
  if (featuredMonth !== undefined) place.featuredMonth = featuredMonth;
  if (displayOrder !== undefined) place.displayOrder = Number(displayOrder) || 0;
  if (isActive !== undefined) place.isActive = toBool(isActive, place.isActive);
  if (bestMonths !== undefined) {
    place.bestMonths = Array.isArray(bestMonths)
      ? bestMonths
      : String(bestMonths).split(',').map((m) => m.trim()).filter(Boolean);
  }

  if (req.file) {
    removeUpload(place.image);
    place.image = toPublicPath(req.file);
  } else if (toBool(removeImage, false)) {
    removeUpload(place.image);
    place.image = '';
  } else if (imageUrl !== undefined && imageUrl.trim() !== place.image) {
    place.image = imageUrl.trim();
  }

  await place.save();
  emit('place:updated', place);
  res.json(place);
});

// PATCH /api/places/:id/placement (Quick toggle for Home Page, Monthly Pick, Active)
router.patch('/:id/placement', protect, requirePermission('hotels', 'edit'), async (req, res) => {
  const { showOnHome, isMonthlyPick, featuredMonth, isActive, displayOrder } = req.body || {};
  const update = {};
  if (showOnHome !== undefined) update.showOnHome = Boolean(showOnHome);
  if (isMonthlyPick !== undefined) {
    update.isMonthlyPick = Boolean(isMonthlyPick);
    if (showOnHome === undefined) update.showOnHome = Boolean(isMonthlyPick);
  }
  if (featuredMonth !== undefined) update.featuredMonth = featuredMonth;
  if (isActive !== undefined) update.isActive = Boolean(isActive);
  if (displayOrder !== undefined) update.displayOrder = Number(displayOrder) || 0;

  const place = await Place.findByIdAndUpdate(req.params.id, { $set: update }, { new: true });
  if (!place) return res.status(404).json({ message: 'Place not found' });

  emit('place:updated', place);
  res.json(place);
});

// DELETE /api/places/:id
router.delete('/:id', protect, requirePermission('hotels', 'edit'), async (req, res) => {
  const place = await Place.findByIdAndDelete(req.params.id);
  if (!place) return res.status(404).json({ message: 'Place not found' });

  removeUpload(place.image);
  emit('place:deleted', { _id: place._id });
  res.json({ _id: place._id, message: 'Place deleted successfully' });
});

export default router;
