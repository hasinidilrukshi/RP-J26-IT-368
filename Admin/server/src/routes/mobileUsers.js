import { Router } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import MobileUser from '../models/MobileUser.js';
import { protect, requirePermission } from '../middleware/auth.js';
import { emit } from '../realtime.js';

const router = Router();

const serializeMobileUser = (u) => {
  const displayName = u.fullName || u.name || 'Unnamed User';
  const handle = u.username || (u.email ? u.email.split('@')[0] : displayName.toLowerCase().replace(/\s+/g, '_'));
  const isDisabled = u.status === 'disabled' || u.disabled === true;

  return {
    _id: u._id,
    username: handle,
    fullName: displayName,
    name: displayName,
    email: u.email || '',
    phone: u.phone || '',
    country: u.country || '',
    avatar: u.avatar || '',
    device: u.device || 'Mobile App',
    status: isDisabled ? 'disabled' : 'active',
    disabledReason: u.disabledReason || '',
    disabledAt: u.disabledAt || null,
    passwordResetAt: u.passwordResetAt || null,
    mustChangePassword: Boolean(u.mustChangePassword),
    lastLogin: u.lastLogin || null,
    createdAt: u.createdAt || u.created_at || null,
  };
};

const signMobileToken = (user) =>
  jwt.sign(
    { sub: user._id, username: user.username || user.email, type: 'mobile_user' },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '30d' }
  );

// ═════════════════════════ PUBLIC MOBILE APP AUTH ═════════════════════════

// POST /api/mobile-users/register
router.post('/register', async (req, res) => {
  const { username, fullName, name, email, password, phone, country, device } = req.body || {};
  const resolvedName = (fullName || name || '').trim();

  if (!resolvedName || !email || !password) {
    return res.status(400).json({ message: 'Name, email, and password are required' });
  }
  if (String(password).length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters' });
  }

  const normalizedEmail = String(email).toLowerCase().trim();
  const normalizedUsername = username
    ? String(username).toLowerCase().trim()
    : normalizedEmail.split('@')[0];

  const existing = await MobileUser.findOne({
    $or: [{ email: normalizedEmail }, ...(username ? [{ username: normalizedUsername }] : [])],
  });
  if (existing) {
    const field = existing.email === normalizedEmail ? 'Email' : 'Username';
    return res.status(409).json({ message: `${field} is already registered` });
  }

  const user = await MobileUser.create({
    username: normalizedUsername,
    name: resolvedName,
    fullName: resolvedName,
    email: normalizedEmail,
    password: String(password),
    phone: phone ? String(phone).trim() : '',
    country: country ? String(country).trim() : '',
    device: device || 'Android',
    status: 'active',
    disabled: false,
    lastLogin: new Date(),
    created_at: new Date(),
  });

  const payload = serializeMobileUser(user);
  emit('mobile-user:created', payload);
  res.status(201).json({ token: signMobileToken(user), user: payload });
});

// POST /api/mobile-users/login
router.post('/login', async (req, res) => {
  const { identifier, username, email, password } = req.body || {};
  const loginId = String(identifier || username || email || '').toLowerCase().trim();

  if (!loginId || !password) {
    return res.status(400).json({ message: 'Username/email and password are required' });
  }

  const user = await MobileUser.findOne({
    $or: [{ username: loginId }, { email: loginId }],
  }).select('+password');

  if (!user || !(await user.comparePassword(String(password)))) {
    return res.status(401).json({ message: 'Invalid username or password' });
  }

  if (user.status === 'disabled' || user.disabled === true) {
    return res.status(403).json({
      message: user.disabledReason
        ? `Account disabled: ${user.disabledReason}`
        : 'Your account has been disabled by an administrator',
    });
  }

  await MobileUser.findByIdAndUpdate(user._id, { lastLogin: new Date() });
  res.json({ token: signMobileToken(user), user: serializeMobileUser(user) });
});

// ═════════════════════════ ADMIN MANAGEMENT ROUTES ═════════════════════════

// GET /api/mobile-users
router.get('/', protect, requirePermission('users', 'view'), async (req, res) => {
  const { q, status } = req.query;
  const filter = {};
  if (status === 'disabled') {
    filter.$or = [{ status: 'disabled' }, { disabled: true }];
  } else if (status === 'active') {
    filter.status = { $ne: 'disabled' };
    filter.disabled = { $ne: true };
  }
  if (q && String(q).trim()) {
    const regex = new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const searchOr = [
      { username: regex },
      { name: regex },
      { fullName: regex },
      { email: regex },
      { phone: regex },
      { country: regex },
    ];
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, { $or: searchOr }];
      delete filter.$or;
    } else {
      filter.$or = searchOr;
    }
  }

  const users = await MobileUser.find(filter).sort({ created_at: -1, createdAt: -1 });
  const serialized = users.map(serializeMobileUser);
  res.json({ items: serialized, total: serialized.length });
});

// PATCH /api/mobile-users/:id/status (Disable or enable a mobile user)
router.patch('/:id/status', protect, requirePermission('users', 'edit'), async (req, res) => {
  const { status, reason } = req.body || {};
  if (!['active', 'disabled'].includes(status)) {
    return res.status(400).json({ message: 'Status must be "active" or "disabled"' });
  }

  const update =
    status === 'disabled'
      ? {
          status: 'disabled',
          disabled: true,
          disabledReason: (reason || '').trim(),
          disabledAt: new Date(),
        }
      : {
          status: 'active',
          disabled: false,
          disabledReason: '',
          disabledAt: null,
        };

  const user = await MobileUser.findByIdAndUpdate(req.params.id, { $set: update }, { new: true });
  if (!user) return res.status(404).json({ message: 'Mobile user not found' });

  const payload = serializeMobileUser(user);
  emit('mobile-user:updated', payload);
  res.json(payload);
});

// POST /api/mobile-users/:id/reset-password (Admin resets mobile user's password)
router.post('/:id/reset-password', protect, requirePermission('users', 'edit'), async (req, res) => {
  const { newPassword, mustChangePassword = true } = req.body || {};
  if (!newPassword || String(newPassword).length < 6) {
    return res.status(400).json({ message: 'New password must be at least 6 characters' });
  }

  const hashedPassword = await bcrypt.hash(String(newPassword), 10);
  const user = await MobileUser.findByIdAndUpdate(
    req.params.id,
    {
      $set: {
        password: hashedPassword,
        passwordResetAt: new Date(),
        mustChangePassword: Boolean(mustChangePassword),
      },
    },
    { new: true }
  );
  if (!user) return res.status(404).json({ message: 'Mobile user not found' });

  const payload = serializeMobileUser(user);
  emit('mobile-user:updated', payload);
  res.json({ user: payload, message: `Password reset for @${payload.username}` });
});

// DELETE /api/mobile-users/:id
router.delete('/:id', protect, requirePermission('users', 'edit'), async (req, res) => {
  const user = await MobileUser.findByIdAndDelete(req.params.id);
  if (!user) return res.status(404).json({ message: 'Mobile user not found' });

  emit('mobile-user:deleted', { _id: user._id });
  res.json({ _id: user._id, message: 'Mobile user deleted successfully' });
});

export default router;
