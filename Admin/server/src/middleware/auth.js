import jwt from 'jsonwebtoken';
import Admin from '../models/Admin.js';

export function signToken(admin) {
  return jwt.sign({ id: admin._id, role: admin.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

/** Protects admin-only routes. Expects `Authorization: Bearer <token>` */
export async function protect(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: 'Not authorized – please log in' });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const admin = await Admin.findById(decoded.id);
    if (!admin) return res.status(401).json({ message: 'Admin account no longer exists' });
    if (admin.status === 'inactive') return res.status(403).json({ message: 'Account is deactivated' });
    req.admin = admin;
    next();
  } catch {
    return res.status(401).json({ message: 'Session expired – please log in again' });
  }
}

/** Requires superadmin role */
export function requireSuperAdmin(req, res, next) {
  if (req.admin?.role !== 'superadmin') {
    return res.status(403).json({ message: 'Access denied: Super Admin permission required' });
  }
  next();
}

/** Check section permission ('view' or 'edit') */
export function requirePermission(section, action = 'view') {
  return (req, res, next) => {
    if (req.admin?.role === 'superadmin') return next();
    const perm = req.admin?.permissions?.[section] || 'none';
    if (action === 'view' && (perm === 'view' || perm === 'edit')) return next();
    if (action === 'edit' && perm === 'edit') return next();
    return res.status(403).json({
      message: `Access denied: you do not have ${action} permission for ${section}`,
    });
  };
}
