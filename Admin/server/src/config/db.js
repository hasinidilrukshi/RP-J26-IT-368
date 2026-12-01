import dns from 'node:dns';
import mongoose from 'mongoose';

// Fix for Node.js on Windows when local router/ISP DNS blocks or fails on SRV queries
try {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
} catch {
  // ignore
}

export async function connectDB(uri) {
  if (!uri || uri.includes('<user>')) {
    throw new Error('MONGODB_URI is missing. Copy server/.env.example to server/.env and add your Atlas connection string.');
  }
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);
  console.log(`✅ MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
}
