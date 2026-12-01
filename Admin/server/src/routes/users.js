import { Router } from 'express';
import Admin from '../models/Admin.js';
import { protect, requirePermission } from '../middleware/auth.js';
import { upload, toPublicPath, removeUpload, parseBody } from '../middleware/upload.js';

const router = Router();

const serializeUser = (a) => ({
  _id: a._id,
  name: a.name,
  email: a.email,
  phone: a.phone || '',
  role: a.role,
  status: a.status || 'active',
  permissions: a.permissions || {
    threats: a.role === 'superadmin' ? 'edit' : 'view',
    hotels: a.role === 'superadmin' ? 'edit' : 'view',
    liveMap: 'view',
    stats: 'view',
    users: a.role === 'superadmin' ? 'edit' : 'none',
  },
  bio: a.bio || '',
  avatar: a.avatar || '',
  lastLogin: a.lastLogin,
  createdAt: a.createdAt,
});

// GET /api/users (List all team members/admins)
router.get('/', protect, requirePermission('users', 'view'), async (req, res) => {
  const users = await Admin.find().sort({ createdAt: -1 });
  const serialized = users.map(serializeUser);
  res.json({ items: serialized, users: serialized, total: serialized.length });
});

// GET /api/users/:id
router.get('/:id', protect, requirePermission('users', 'view'), async (req, res) => {
  const user = await Admin.findById(req.params.id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  res.json(serializeUser(user));
});

// POST /api/users (Create a new user with custom section permissions)
router.post('/', protect, requirePermission('users', 'edit'), upload.single('avatar'), async (req, res) => {
  const body = parseBody(req);
  const { name, email, password, phone, role, bio, permissions, status } = body;

  if (!name || !email || !password) {
    return res.status(400).json({ message: 'Name, email, and password are required' });
  }

  if (password.length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters' });
  }

  const existing = await Admin.findOne({ email: String(email).toLowerCase().trim() });
  if (existing) {
    return res.status(409).json({ message: 'An account with this email already exists' });
  }

  const userRole = role === 'superadmin' ? 'superadmin' : 'admin';
  const userPermissions =
    userRole === 'superadmin'
      ? { threats: 'edit', hotels: 'edit', liveMap: 'view', stats: 'view', users: 'edit' }
      : {
          threats: permissions?.threats || 'view',
          hotels: permissions?.hotels || 'view',
          liveMap: permissions?.liveMap || 'view',
          stats: permissions?.stats || 'view',
          users: permissions?.users || 'none',
        };

  const newUser = new Admin({
    name: name.trim(),
    email: email.toLowerCase().trim(),
    password,
    phone: phone ? phone.trim() : '',
    role: userRole,
    status: status || 'active',
    permissions: userPermissions,
    bio: bio ? bio.trim() : '',
    avatar: req.file ? toPublicPath(req.file) : '',
  });

  await newUser.save();
  res.status(201).json(serializeUser(newUser));
});

// PUT /api/users/:id (Update user info, role, and section permissions)
router.put('/:id', protect, requirePermission('users', 'edit'), upload.single('avatar'), async (req, res) => {
  const user = await Admin.findById(req.params.id);
  if (!user) return res.status(404).json({ message: 'User not found' });

  const body = parseBody(req);
  const { name, email, password, phone, role, bio, permissions, status, removeAvatar } = body;

  if (name) user.name = name.trim();
  if (phone !== undefined) user.phone = phone.trim();
  if (bio !== undefined) user.bio = bio.trim();
  if (status) user.status = status;

  if (email && email.toLowerCase().trim() !== user.email) {
    const exists = await Admin.exists({
      email: email.toLowerCase().trim(),
      _id: { $ne: user._id },
    });
    if (exists) return res.status(409).json({ message: 'Email is already used by another user' });
    user.email = email.toLowerCase().trim();
  }

  if (password && password.length >= 6) {
    user.password = password;
  }

  if (role) {
    user.role = role === 'superadmin' ? 'superadmin' : 'admin';
  }

  if (user.role === 'superadmin') {
    user.permissions = { threats: 'edit', hotels: 'edit', liveMap: 'view', stats: 'view', users: 'edit' };
  } else if (permissions) {
    user.permissions = {
      threats: permissions.threats || user.permissions.threats || 'view',
      hotels: permissions.hotels || user.permissions.hotels || 'view',
      liveMap: permissions.liveMap || user.permissions.liveMap || 'view',
      stats: permissions.stats || user.permissions.stats || 'view',
      users: permissions.users || user.permissions.users || 'none',
    };
  }

  if (req.file) {
    removeUpload(user.avatar);
    user.avatar = toPublicPath(req.file);
  } else if (removeAvatar) {
    removeUpload(user.avatar);
    user.avatar = '';
  }

  await user.save();
  res.json(serializeUser(user));
});

// PATCH /api/users/:id/status
router.patch('/:id/status', protect, requirePermission('users', 'edit'), async (req, res) => {
  if (req.params.id === String(req.admin._id)) {
    return res.status(400).json({ message: 'You cannot change your own active status' });
  }

  const { status } = req.body || {};
  if (!['active', 'inactive'].includes(status)) {
    return res.status(400).json({ message: 'Invalid status' });
  }

  const user = await Admin.findByIdAndUpdate(req.params.id, { status }, { new: true });
  if (!user) return res.status(404).json({ message: 'User not found' });
  res.json(serializeUser(user));
});

// DELETE /api/users/:id
router.delete('/:id', protect, requirePermission('users', 'edit'), async (req, res) => {
  if (req.params.id === String(req.admin._id)) {
    return res.status(400).json({ message: 'You cannot delete your own account' });
  }

  const user = await Admin.findByIdAndDelete(req.params.id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  removeUpload(user.avatar);
  res.json({ _id: user._id, message: 'User deleted successfully' });
});

export default router;
