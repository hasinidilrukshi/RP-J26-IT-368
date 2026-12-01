import { Router } from 'express';
import Threat, { THREAT_TYPES, SEVERITIES } from '../models/Threat.js';
import { protect } from '../middleware/auth.js';
import { upload, toPublicPath, removeUpload, parseBody } from '../middleware/upload.js';
import { emit } from '../realtime.js';
import { distanceToRoute, paddedBox, parsePath } from '../utils/geo.js';

const router = Router();

/** Only threats that are active and not expired */
const liveFilter = () => ({
  status: 'active',
  startAt: { $lte: new Date() },
  $or: [{ expiresAt: null }, { expiresAt: { $exists: false } }, { expiresAt: { $gt: new Date() } }],
});

function buildThreat(body) {
  const data = {};
  ['title', 'description', 'type', 'severity', 'address', 'status'].forEach((k) => {
    if (body[k] !== undefined) data[k] = body[k];
  });
  if (body.radius !== undefined) data.radius = Number(body.radius) || 0;
  if (body.startAt !== undefined) data.startAt = body.startAt ? new Date(body.startAt) : new Date();
  if (body.expiresAt !== undefined) data.expiresAt = body.expiresAt ? new Date(body.expiresAt) : null;
  if (body.lat !== undefined && body.lng !== undefined) {
    data.location = { type: 'Point', coordinates: [Number(body.lng), Number(body.lat)] };
  }
  return data;
}

/* ───────────────────────── PUBLIC (Flutter app + dashboard) ───────────────────────── */

// GET /api/threats?status=active|resolved|live&type=&severity=&q=&lat=&lng=&maxDistance=&page=&limit=
router.get('/', async (req, res) => {
  const { status, type, severity, q, lat, lng, maxDistance, page = 1, limit = 100 } = req.query;
  let filter = {};

  if (status === 'live') filter = liveFilter();
  else if (status) filter.status = status;
  if (type) filter.type = { $in: String(type).split(',') };
  if (severity) filter.severity = { $in: String(severity).split(',') };
  if (q) {
    const rx = { $regex: String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
    filter.$and = [{ $or: [{ title: rx }, { description: rx }, { address: rx }] }];
  }

  if (lat && lng) {
    filter.location = {
      $near: {
        $geometry: { type: 'Point', coordinates: [Number(lng), Number(lat)] },
        $maxDistance: Number(maxDistance) || 50000,
      },
    };
  }

  const lim = Math.min(Number(limit) || 100, 500);
  const skip = (Math.max(Number(page), 1) - 1) * lim;
  const query = Threat.find(filter).skip(skip).limit(lim);
  if (!filter.location) query.sort({ createdAt: -1 });

  const [items, total] = await Promise.all([
    query,
    filter.location ? Promise.resolve(null) : Threat.countDocuments(filter),
  ]);
  res.json({ items, threats: items, data: items, total: total ?? items.length, page: Number(page), limit: lim });
});

// POST /api/threats/along-route  { path: [[lat,lng],...], maxDistance: 2000 }
router.post('/along-route', async (req, res) => {
  const path = parsePath(req.body?.path);
  if (!path) return res.status(400).json({ message: 'path must be an array of [lat,lng] points' });
  const maxDistance = Number(req.body?.maxDistance) || 2000;

  const box = paddedBox(path, maxDistance + 50000);
  const candidates = await Threat.find({
    ...liveFilter(),
    location: { $geoWithin: { $box: box } },
  });

  const items = candidates
    .map((t) => {
      const d = distanceToRoute([t.lat, t.lng], path);
      return { threat: t, distance: d };
    })
    // a threat is on route if the route enters its affected radius (+ buffer)
    .filter(({ threat, distance }) => distance <= maxDistance + (threat.radius || 0))
    .sort((a, b) => a.distance - b.distance)
    .map(({ threat, distance }) => ({ ...threat.toJSON(), distanceFromRoute: Math.round(distance) }));

  res.json({ items, total: items.length });
});

// GET /api/threats/meta
router.get('/meta', (_req, res) => res.json({ types: THREAT_TYPES, severities: SEVERITIES }));

// GET /api/threats/:id
router.get('/:id', async (req, res) => {
  const threat = await Threat.findById(req.params.id);
  if (!threat) return res.status(404).json({ message: 'Threat not found' });
  res.json(threat);
});

/* ───────────────────────── ADMIN ONLY ───────────────────────── */

// POST /api/threats (multipart: payload + image)
router.post('/', protect, upload.single('image'), async (req, res) => {
  const data = buildThreat(parseBody(req));
  if (!data.location) return res.status(400).json({ message: 'Pick a location on the map' });
  if (req.file) data.image = toPublicPath(req.file);
  data.createdBy = req.admin._id;

  const threat = await Threat.create(data);
  emit('threat:created', threat);
  emit('notification:threat', {
    action: 'created',
    title: `⚠️ New ${threat.severity.toUpperCase()} Alert: ${threat.title}`,
    body: threat.description || `Hazard reported near ${threat.address || 'your route'}`,
    severity: threat.severity,
    type: threat.type,
    threat,
  });
  res.status(201).json(threat);
});

// PUT /api/threats/:id
router.put('/:id', protect, upload.single('image'), async (req, res) => {
  const threat = await Threat.findById(req.params.id);
  if (!threat) return res.status(404).json({ message: 'Threat not found' });

  const body = parseBody(req);
  Object.assign(threat, buildThreat(body));
  if (req.file) {
    removeUpload(threat.image);
    threat.image = toPublicPath(req.file);
  } else if (body.removeImage) {
    removeUpload(threat.image);
    threat.image = '';
  }

  await threat.save();
  emit('threat:updated', threat);
  emit('notification:threat', {
    action: 'updated',
    title: `🔔 Threat Updated: ${threat.title}`,
    body: threat.description || `Status: ${threat.status} · ${threat.address || ''}`,
    severity: threat.severity,
    type: threat.type,
    threat,
  });
  res.json(threat);
});

// PATCH /api/threats/:id/status { status }
router.patch('/:id/status', protect, async (req, res) => {
  const { status } = req.body || {};
  if (!['active', 'resolved'].includes(status)) return res.status(400).json({ message: 'Invalid status' });
  const threat = await Threat.findByIdAndUpdate(req.params.id, { status }, { returnDocument: 'after' });
  if (!threat) return res.status(404).json({ message: 'Threat not found' });
  emit('threat:updated', threat);
  emit('notification:threat', {
    action: status === 'resolved' ? 'resolved' : 'reactivated',
    title: status === 'resolved' ? `✅ Hazard Resolved: ${threat.title}` : `⚠️ Hazard Active: ${threat.title}`,
    body: threat.description || threat.address || '',
    severity: threat.severity,
    type: threat.type,
    threat,
  });
  res.json(threat);
});

// DELETE /api/threats/:id
router.delete('/:id', protect, async (req, res) => {
  const threat = await Threat.findByIdAndDelete(req.params.id);
  if (!threat) return res.status(404).json({ message: 'Threat not found' });
  removeUpload(threat.image);
  emit('threat:deleted', { _id: threat._id });
  res.json({ _id: threat._id });
});

export default router;
