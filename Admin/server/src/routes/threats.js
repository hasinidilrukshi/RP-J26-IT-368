import { Router } from 'express';
import Threat, { THREAT_TYPES, SEVERITIES } from '../models/Threat.js';
import { protect, protectMobileUser } from '../middleware/auth.js';
import { upload, toPublicPath, removeUpload, parseBody } from '../middleware/upload.js';
import { emit } from '../realtime.js';
import { distanceToRoute, paddedBox, parsePath } from '../utils/geo.js';

const router = Router();

const approvedFilter = {
  $or: [{ approvalStatus: { $in: ['approved', 'auto_approved'] } }, { approvalStatus: { $exists: false } }],
};

/** Only threats that are approved, active, and not expired (for mobile app) */
const liveFilter = () => ({
  status: 'active',
  startAt: { $lte: new Date() },
  $and: [
    approvedFilter,
    { $or: [{ expiresAt: null }, { expiresAt: { $exists: false } }, { expiresAt: { $gt: new Date() } }] },
  ],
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

// GET /api/threats?status=active|resolved|live&approvalStatus=&publicOnly=true&type=&severity=&q=&lat=&lng=&maxDistance=&page=&limit=
router.get('/', async (req, res) => {
  const { status, approvalStatus, publicOnly, type, severity, q, lat, lng, maxDistance, page = 1, limit = 100 } = req.query;
  let filter = {};

  if (status === 'live') filter = liveFilter();
  else {
    if (status) filter.status = status;
    if (publicOnly === 'true') {
      filter.$and = [...(filter.$and || []), approvedFilter];
    } else if (approvalStatus) {
      filter.approvalStatus = { $in: String(approvalStatus).split(',') };
    }
  }
  if (type) filter.type = { $in: String(type).split(',') };
  if (severity) filter.severity = { $in: String(severity).split(',') };
  if (q) {
    const rx = { $regex: String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
    filter.$and = [
      ...(filter.$and || []),
      { $or: [{ title: rx }, { description: rx }, { address: rx }, { reporterName: rx }, { reporterUsername: rx }] },
    ];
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

/* ───────────────────────── MOBILE USER REPORT (Login Required) ───────────────────────── */

// POST /api/threats/mobile-report  (requires mobile JWT; auto-approves if 3+ distinct users report same type within 1km)
router.post('/mobile-report', protectMobileUser, upload.single('image'), async (req, res) => {
  const body = parseBody(req);
  const data = buildThreat(body);
  if (!data.title?.trim() || !data.type || !data.location) {
    return res.status(400).json({ message: 'Title, threat type (reason), and location (lat/lng) are required' });
  }
  if (req.file) data.image = toPublicPath(req.file);

  const u = req.mobileUser;
  const reporterName = u.fullName || u.name || 'Mobile User';
  const reporterUsername = u.username || (u.email ? u.email.split('@')[0] : reporterName.toLowerCase().replace(/\s+/g, '_'));
  const reporterEntry = { userId: u._id, name: reporterName, username: reporterUsername, reportedAt: new Date() };

  // Find existing non-rejected threats of the SAME type within 1 km (1000m)
  const nearby = await Threat.find({
    type: data.type,
    status: 'active',
    approvalStatus: { $ne: 'rejected' },
    location: {
      $near: {
        $geometry: data.location,
        $maxDistance: 1000, // 1 km
      },
    },
  }).limit(10);

  if (nearby.length > 0) {
    const primary = nearby[0];
    const existingReporters = Array.isArray(primary.reporters) ? primary.reporters : [];
    const alreadyReported = existingReporters.some((r) => String(r.userId) === String(u._id));

    if (!alreadyReported) {
      primary.reporters = [...existingReporters, reporterEntry];
      primary.reportCount = primary.reporters.length;
    }

    // Auto-approve when 3 or more distinct users report the same reason within 1 km
    if (primary.reportCount >= 3 && primary.approvalStatus === 'pending') {
      primary.approvalStatus = 'auto_approved';
      primary.autoApproved = true;
      primary.status = 'active';
      primary.reviewedAt = new Date();
      await primary.save();

      emit('threat:created', primary);
      emit('threat:updated', primary);
      emit('notification:threat', {
        action: 'created',
        title: `⚠️ Auto-Verified Alert (${primary.reportCount} reports): ${primary.title}`,
        body: primary.description || `Confirmed by ${primary.reportCount} travellers within 1 km`,
        severity: primary.severity,
        type: primary.type,
        threat: primary,
      });

      return res.status(200).json({
        threat: primary,
        autoApproved: true,
        reportCount: primary.reportCount,
        message: `Auto-approved! ${primary.reportCount} travellers reported this ${primary.type} within 1 km.`,
      });
    }

    await primary.save();
    emit('threat:updated', primary);
    return res.status(200).json({
      threat: primary,
      autoApproved: primary.approvalStatus === 'auto_approved' || primary.approvalStatus === 'approved',
      reportCount: primary.reportCount,
      message:
        primary.approvalStatus === 'pending'
          ? `Report recorded (${primary.reportCount}/3 for auto-approval). Waiting for admin review.`
          : 'Your confirmation was added to this live threat alert.',
    });
  }

  // Brand-new mobile report -> starts as pending (hidden from mobile app until approved or 3+ users report within 1km)
  const threat = await Threat.create({
    ...data,
    status: 'active',
    source: 'mobile_user',
    approvalStatus: 'pending',
    autoApproved: false,
    reportedBy: u._id,
    reporterName,
    reporterUsername,
    reporters: [reporterEntry],
    reportCount: 1,
  });

  emit('threat:pending', threat);
  res.status(201).json({
    threat,
    autoApproved: false,
    reportCount: 1,
    message: 'Threat report submitted for admin review. It will appear in the app once approved (or when 3+ users report within 1 km).',
  });
});

/* ───────────────────────── ADMIN ONLY ───────────────────────── */

// PATCH /api/threats/:id/approve
router.patch('/:id/approve', protect, async (req, res) => {
  const threat = await Threat.findByIdAndUpdate(
    req.params.id,
    {
      $set: {
        approvalStatus: 'approved',
        status: 'active',
        reviewedBy: req.admin._id,
        reviewedAt: new Date(),
        rejectionReason: '',
      },
    },
    { returnDocument: 'after' }
  );
  if (!threat) return res.status(404).json({ message: 'Threat not found' });

  emit('threat:updated', threat);
  emit('threat:created', threat);
  emit('notification:threat', {
    action: 'created',
    title: `⚠️ Verified Alert: ${threat.title}`,
    body: threat.description || `Approved hazard near ${threat.address || 'your route'}`,
    severity: threat.severity,
    type: threat.type,
    threat,
  });
  res.json(threat);
});

// PATCH /api/threats/:id/reject (Hide / Reject fake or invalid report)
router.patch('/:id/reject', protect, async (req, res) => {
  const { reason } = req.body || {};
  const threat = await Threat.findByIdAndUpdate(
    req.params.id,
    {
      $set: {
        approvalStatus: 'rejected',
        status: 'resolved',
        reviewedBy: req.admin._id,
        reviewedAt: new Date(),
        rejectionReason: (reason || '').trim(),
      },
    },
    { returnDocument: 'after' }
  );
  if (!threat) return res.status(404).json({ message: 'Threat not found' });

  emit('threat:updated', threat);
  res.json(threat);
});

// POST /api/threats (multipart: payload + image)
router.post('/', protect, upload.single('image'), async (req, res) => {
  const data = buildThreat(parseBody(req));
  if (!data.location) return res.status(400).json({ message: 'Pick a location on the map' });
  if (req.file) data.image = toPublicPath(req.file);
  data.createdBy = req.admin._id;
  data.source = 'admin';
  data.approvalStatus = 'approved';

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
