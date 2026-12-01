/**
 * Creates the first admin account from .env values.
 * Usage:  npm run seed            -> create admin (skips if exists)
 *         npm run seed -- --demo  -> also insert a few demo threats & hotels (Sri Lanka)
 */
import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import Admin from './models/Admin.js';
import Threat from './models/Threat.js';
import Hotel from './models/Hotel.js';

const pt = (lat, lng) => ({ type: 'Point', coordinates: [lng, lat] });

async function run() {
  await connectDB(process.env.MONGODB_URI);

  const email = (process.env.ADMIN_EMAIL || 'admin@travelbuddy.com').toLowerCase();
  let admin = await Admin.findOne({ email });
  if (admin) {
    console.log(`ℹ️  Admin ${email} already exists`);
  } else {
    admin = await Admin.create({
      name: process.env.ADMIN_NAME || 'Super Admin',
      email,
      password: process.env.ADMIN_PASSWORD || 'Admin@123',
      role: 'superadmin',
    });
    console.log(`✅ Admin created: ${email} / ${process.env.ADMIN_PASSWORD || 'Admin@123'}`);
  }

  if (process.argv.includes('--demo')) {
    const inDays = (d) => new Date(Date.now() + d * 86400000);
    await Threat.insertMany([
      { title: 'Landslide warning – Haputale Pass', type: 'landslide', severity: 'high', location: pt(6.7684, 80.9591), radius: 1500, address: 'Haputale, Badulla', description: 'Heavy rain caused loose soil. Avoid the pass after dark.', expiresAt: inDays(3), createdBy: admin._id },
      { title: 'Wild elephants crossing', type: 'wildlife', severity: 'medium', location: pt(8.0362, 80.7543), radius: 800, address: 'Habarana – Dambulla Rd', description: 'Elephant herd seen near the road between 6pm–8pm.', createdBy: admin._id },
      { title: 'Flooding in Ratnapura town', type: 'flood', severity: 'critical', location: pt(6.6828, 80.3992), radius: 3000, address: 'Ratnapura', description: 'Kalu Ganga overflow. Main roads under water.', expiresAt: inDays(2), createdBy: admin._id },
      { title: 'Road works – Kandy Road', type: 'road_block', severity: 'low', location: pt(7.0873, 80.0144), radius: 300, address: 'Nittambuwa', description: 'Single lane traffic, expect 20 min delay.', createdBy: admin._id },
    ]);
    await Hotel.insertMany([
      { name: 'Misty Peaks Resort', city: 'Ella', address: 'Passara Rd, Ella', location: pt(6.8667, 81.0466), stars: 4, pricePerNight: 18500, amenities: ['wifi', 'parking', 'restaurant', 'breakfast'], description: 'Boutique resort with views of Ella Rock.', contact: { phone: '+94 57 222 1111', email: 'stay@mistypeaks.lk', website: 'https://mistypeaks.lk' }, createdBy: admin._id },
      { name: 'Lakeside Kandy Inn', city: 'Kandy', address: 'Lake Rd, Kandy', location: pt(7.2906, 80.6337), stars: 3, pricePerNight: 9500, amenities: ['wifi', 'ac', 'breakfast'], description: 'Walking distance to the Temple of the Tooth.', contact: { phone: '+94 81 222 3344' }, createdBy: admin._id },
      { name: 'Sigiriya Jungle Lodge', city: 'Sigiriya', address: 'Inamaluwa, Sigiriya', location: pt(7.9570, 80.7603), stars: 5, pricePerNight: 42000, amenities: ['wifi', 'pool', 'spa', 'restaurant', 'bar', 'airport_shuttle'], description: 'Luxury eco lodge facing Lion Rock.', contact: { phone: '+94 66 228 9999', website: 'https://sigiriyalodge.lk' }, createdBy: admin._id },
    ]);
    console.log('✅ Demo threats & hotels inserted');
  }

  await mongoose.disconnect();
}

run().catch((e) => {
  console.error('❌ Seed failed:', e.message);
  process.exit(1);
});
