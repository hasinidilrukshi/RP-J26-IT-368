import 'dotenv/config';
import { connectDB } from './config/db.js';
import Category from './models/Category.js';

export const SEED_CATEGORIES = [
  {
    name: 'Sunny',
    slug: 'sunny',
    subtitle: 'Beaches',
    image: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80',
    bgColor: '#FFE8C8',
    textColor: '#6A3D0A',
    displayOrder: 1,
    isActive: true,
  },
  {
    name: 'Cool',
    slug: 'cool',
    subtitle: 'Hill country',
    image: 'https://images.unsplash.com/photo-1566296314736-6eaac1ca0cb9?auto=format&fit=crop&w=800&q=80',
    bgColor: '#E1EFEA',
    textColor: '#164A3E',
    displayOrder: 2,
    isActive: true,
  },
  {
    name: 'Historical',
    slug: 'historical',
    subtitle: 'Ancient sites',
    image: 'https://images.unsplash.com/photo-1588598198321-9735fd52df55?auto=format&fit=crop&w=800&q=80',
    bgColor: '#EFE5DC',
    textColor: '#593A23',
    displayOrder: 3,
    isActive: true,
  },
  {
    name: 'Wild',
    slug: 'wild',
    subtitle: 'Wildlife',
    image: 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=800&q=80',
    bgColor: '#E5EEDB',
    textColor: '#2E4A1E',
    displayOrder: 4,
    isActive: true,
  },
  {
    name: 'Culture',
    slug: 'culture',
    subtitle: 'Local traditions',
    image: 'https://images.unsplash.com/photo-1625736300986-c9d6e4c1d5e5?auto=format&fit=crop&w=800&q=80',
    bgColor: '#F6DFEA',
    textColor: '#7B224B',
    displayOrder: 5,
    isActive: true,
  },
  {
    name: 'Tropical',
    slug: 'tropical',
    subtitle: 'Forests & palms',
    image: 'https://images.unsplash.com/photo-1552465011-b4e21bf6e79a?auto=format&fit=crop&w=800&q=80',
    bgColor: '#DFF0EB',
    textColor: '#154C3F',
    displayOrder: 6,
    isActive: true,
  },
];

async function run() {
  await connectDB(process.env.MONGODB_URI);
  let inserted = 0;
  for (const c of SEED_CATEGORIES) {
    const exists = await Category.findOne({ slug: c.slug });
    if (!exists) {
      await Category.create(c);
      inserted += 1;
    }
  }
  const total = await Category.countDocuments();
  console.log(`✅ Categories seeded: ${inserted} added (${total} total in MongoDB)`);
  process.exit(0);
}

run().catch((err) => {
  console.error('❌ Seed failed:', err.message);
  process.exit(1);
});
