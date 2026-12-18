import 'dotenv/config';
import http from 'http';
import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import multer from 'multer';

import { connectDB } from './config/db.js';
import { initRealtime } from './realtime.js';
import { UPLOAD_DIR } from './middleware/upload.js';
import authRoutes from './routes/auth.js';
import threatRoutes from './routes/threats.js';
import hotelRoutes from './routes/hotels.js';
import statsRoutes from './routes/stats.js';
import usersRoutes from './routes/users.js';
import mobileUsersRoutes from './routes/mobileUsers.js';
import placesRoutes from './routes/places.js';
import categoriesRoutes from './routes/categories.js';

const PORT = process.env.PORT || 5000;
const origins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map((o) => o.trim());

const app = express();
const server = http.createServer(app);
initRealtime(server, origins);

// Allow web dashboard, Flutter Web, Android emulator (10.0.2.2), and LAN mobile devices
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use(morgan('dev'));
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d' }));

app.get('/api/health', (_req, res) => res.json({ ok: true, time: new Date().toISOString() }));
app.use('/api/auth', authRoutes);
app.use('/api/threats', threatRoutes);
app.use('/api/hotels', hotelRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/mobile-users', mobileUsersRoutes);
app.use('/api/places', placesRoutes);
app.use('/api/categories', categoriesRoutes);

app.use((_req, res) => res.status(404).json({ message: 'Route not found' }));

// Central error handler (Express 5 forwards async errors here automatically)
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ message: err.code === 'LIMIT_FILE_SIZE' ? 'Image must be under 5MB' : err.message });
  }
  if (err.name === 'ValidationError') {
    return res.status(400).json({ message: Object.values(err.errors).map((e) => e.message).join(', ') });
  }
  if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid id' });
  console.error(err);
  res.status(err.status || 500).json({ message: err.message || 'Server error' });
});

connectDB(process.env.MONGODB_URI)
  .then(() => {
    server.listen(PORT, '0.0.0.0', () => {
      console.log(`🚀 Travel Buddy API running on http://localhost:${PORT}`);
      console.log(`   Socket.IO realtime ready on the same port`);
    });
  })
  .catch((err) => {
    console.error('❌ Failed to start:', err.message);
    process.exit(1);
  });
