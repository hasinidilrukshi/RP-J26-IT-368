import { Router } from 'express';
import Threat from '../models/Threat.js';
import Hotel from '../models/Hotel.js';
import { protect } from '../middleware/auth.js';
import { connectedClients } from '../realtime.js';

const router = Router();

// GET /api/stats  – dashboard overview numbers
router.get('/', protect, async (_req, res) => {
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 24 * 3600 * 1000);

  const [threatTotal, threatActive, threatCritical, threatsThisWeek, hotelTotal, hotelActive, bySeverity, byType, avgStars] =
    await Promise.all([
      Threat.countDocuments(),
      Threat.countDocuments({ status: 'active' }),
      Threat.countDocuments({ status: 'active', severity: 'critical' }),
      Threat.countDocuments({ createdAt: { $gte: weekAgo } }),
      Hotel.countDocuments(),
      Hotel.countDocuments({ isActive: true }),
      Threat.aggregate([{ $match: { status: 'active' } }, { $group: { _id: '$severity', count: { $sum: 1 } } }]),
      Threat.aggregate([{ $match: { status: 'active' } }, { $group: { _id: '$type', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
      Hotel.aggregate([{ $group: { _id: null, avg: { $avg: '$stars' } } }]),
    ]);

  res.json({
    threats: {
      total: threatTotal,
      active: threatActive,
      critical: threatCritical,
      thisWeek: threatsThisWeek,
      bySeverity: Object.fromEntries(bySeverity.map((s) => [s._id, s.count])),
      byType: byType.map((t) => ({ type: t._id, count: t.count })),
    },
    hotels: { total: hotelTotal, active: hotelActive, avgStars: avgStars[0]?.avg || 0 },
    liveClients: connectedClients(),
  });
});

export default router;
