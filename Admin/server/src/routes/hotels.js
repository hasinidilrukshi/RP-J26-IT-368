import { Router } from 'express';
import Hotel, { AMENITIES } from '../models/Hotel.js';
import { protect } from '../middleware/auth.js';
import { upload, toPublicPath, removeUpload, parseBody } from '../middleware/upload.js';
import { emit } from '../realtime.js';
import { distanceToRoute, paddedBox, parsePath } from '../utils/geo.js';

const router = Router();
const MAX_PHOTOS = 10;

function buildHotel(body) {
  const data = {};
  ['name', 'description', 'address', 'city', 'currency'].forEach((k) => {
    if (body[k] !== undefined) data[k] = body[k];
  });
  if (body.stars !== undefined) data.stars = Math.min(5, Math.max(1, Number(body.stars) || 3));
  if (body.pricePerNight !== undefined) data.pricePerNight = Number(body.pricePerNight) || 0;
  if (body.isActive !== undefined) data.isActive = Boolean(body.isActive);
  if (Array.isArray(body.amenities)) data.amenities = body.amenities.filter((a) => AMENITIES.includes(a));
  if (body.contact) {
    data.contact = {
      phone: body.contact.phone || '',
      email: body.contact.email || '',
      website: body.contact.website || '',
    };
  }
  if (body.lat !== undefined && body.lng !== undefined) {
    data.location = { type: 'Point', coordinates: [Number(body.lng), Number(body.lat)] };
  }
  return data;
}

const escape = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/* ───────────────────────── PUBLIC (Flutter app + dashboard) ───────────────────────── */

// GET /api/hotels?q=&city=&minStars=&amenities=wifi,pool&lat=&lng=&maxDistance=&active=true
router.get('/', async (req, res) => {
  const { q, city, minStars, amenities, lat, lng, maxDistance, active, page = 1, limit = 100 } = req.query;
  const filter = {};

  if (active === 'true') filter.isActive = true;
  if (city) filter.city = { $regex: escape(city), $options: 'i' };
  if (minStars) filter.stars = { $gte: Number(minStars) };
  if (amenities) filter.amenities = { $all: String(amenities).split(',') };
  if (q) {
    const rx = { $regex: escape(q), $options: 'i' };
    filter.$or = [{ name: rx }, { city: rx }, { address: rx }];
  }
  if (lat && lng) {
    filter.location = {
      $near: {
        $geometry: { type: 'Point', coordinates: [Number(lng), Number(lat)] },
        $maxDistance: Number(maxDistance) || 20000,
      },
    };
  }

  const lim = Math.min(Number(limit) || 100, 500);
  const skip = (Math.max(Number(page), 1) - 1) * lim;
  const query = Hotel.find(filter).skip(skip).limit(lim);
  if (!filter.location) query.sort({ createdAt: -1 });

  const [items, total] = await Promise.all([
    query,
    filter.location ? Promise.resolve(null) : Hotel.countDocuments(filter),
  ]);
  res.json({ items, total: total ?? items.length, page: Number(page), limit: lim });
});

// POST /api/hotels/along-route  { path: [[lat,lng],...], maxDistance: 5000, minStars?, amenities? }
// Used by the route planner to suggest stays along the user's route.
router.post('/along-route', async (req, res) => {
  const path = parsePath(req.body?.path);
  if (!path) return res.status(400).json({ message: 'path must be an array of [lat,lng] points' });
  const maxDistance = Number(req.body?.maxDistance) || 5000;

  const filter = { isActive: true, location: { $geoWithin: { $box: paddedBox(path, maxDistance) } } };
  if (req.body?.minStars) filter.stars = { $gte: Number(req.body.minStars) };
  if (Array.isArray(req.body?.amenities) && req.body.amenities.length) filter.amenities = { $all: req.body.amenities };

  const candidates = await Hotel.find(filter);
  const items = candidates
    .map((h) => ({ hotel: h, distance: distanceToRoute([h.lat, h.lng], path) }))
    .filter((x) => x.distance <= maxDistance)
    .sort((a, b) => a.distance - b.distance)
    .map(({ hotel, distance }) => ({ ...hotel.toJSON(), distanceFromRoute: Math.round(distance) }));

  res.json({ items, total: items.length });
});

// GET /api/hotels/meta
router.get('/meta', (_req, res) => res.json({ amenities: AMENITIES }));

// GET /api/hotels/:id
router.get('/:id', async (req, res) => {
  const hotel = await Hotel.findById(req.params.id);
  if (!hotel) return res.status(404).json({ message: 'Hotel not found' });
  res.json(hotel);
});

/* ───────────────────────── ADMIN ONLY ───────────────────────── */

// POST /api/hotels (multipart: payload + photos[])
router.post('/', protect, upload.array('photos', MAX_PHOTOS), async (req, res) => {
  const data = buildHotel(parseBody(req));
  if (!data.location) return res.status(400).json({ message: 'Pick the hotel location on the map' });
  data.photos = (req.files || []).map(toPublicPath);
  data.createdBy = req.admin._id;

  const hotel = await Hotel.create(data);
  emit('hotel:created', hotel);
  res.status(201).json(hotel);
});

// PUT /api/hotels/:id  (payload.keepPhotos = [...existing paths to keep], photos[] = new files)
router.put('/:id', protect, upload.array('photos', MAX_PHOTOS), async (req, res) => {
  const hotel = await Hotel.findById(req.params.id);
  if (!hotel) return res.status(404).json({ message: 'Hotel not found' });

  const body = parseBody(req);
  Object.assign(hotel, buildHotel(body));

  const keep = Array.isArray(body.keepPhotos) ? body.keepPhotos : hotel.photos;
  hotel.photos.filter((p) => !keep.includes(p)).forEach(removeUpload);
  hotel.photos = [...keep, ...(req.files || []).map(toPublicPath)].slice(0, MAX_PHOTOS);

  await hotel.save();
  emit('hotel:updated', hotel);
  res.json(hotel);
});

// DELETE /api/hotels/:id
router.delete('/:id', protect, async (req, res) => {
  const hotel = await Hotel.findByIdAndDelete(req.params.id);
  if (!hotel) return res.status(404).json({ message: 'Hotel not found' });
  hotel.photos.forEach(removeUpload);
  emit('hotel:deleted', { _id: hotel._id });
  res.json({ _id: hotel._id });
});

export default router;
