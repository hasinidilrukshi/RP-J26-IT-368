import 'dotenv/config';
import { connectDB } from './config/db.js';
import Place from './models/Place.js';

export const SEED_PLACES = [
  {
    name: 'Galle Fort',
    category: 'OLD TOWN',
    region: 'Southern Province',
    tagline: 'Dutch colonial ramparts, lighthouse, and oceanfront cafes',
    description:
      'A UNESCO World Heritage walled city on the southwest coast with cobblestone lanes, boutique galleries, and golden sunset views from the ramparts.',
    image: 'https://images.unsplash.com/photo-1586613835341-78c143aef52c?auto=format&fit=crop&w=900&q=80',
    showOnHome: true,
    isMonthlyPick: true,
    featuredMonth: 'December',
    bestMonths: ['December', 'January', 'February', 'March'],
    displayOrder: 1,
    isActive: true,
  },
  {
    name: 'Sigiriya Rock',
    category: 'ROCK FORT',
    region: 'Matale District',
    tagline: 'Ancient sky palace rising above emerald jungle',
    description:
      'Climb the iconic 5th-century Lion Rock fortress to explore royal water gardens, ancient frescoes, and panoramic views across the Cultural Triangle.',
    image: 'https://images.unsplash.com/photo-1588598198321-9735fd52df55?auto=format&fit=crop&w=900&q=80',
    showOnHome: true,
    isMonthlyPick: true,
    featuredMonth: 'December',
    bestMonths: ['December', 'January', 'February', 'March', 'April'],
    displayOrder: 2,
    isActive: true,
  },
  {
    name: 'Kandy',
    category: 'CULTURE',
    region: 'Central Province',
    tagline: 'Temples and lakeside walks',
    description:
      'Sri Lanka’s cultural capital nestled in misty hills, home to the sacred Temple of the Tooth Relic, Kandy Lake, and the Royal Botanical Gardens.',
    image: 'https://images.unsplash.com/photo-1625736300986-c9d6e4c1d5e5?auto=format&fit=crop&w=900&q=80',
    showOnHome: false,
    isMonthlyPick: true,
    featuredMonth: 'December',
    bestMonths: ['December', 'January', 'February', 'July', 'August'],
    displayOrder: 3,
    isActive: true,
  },
  {
    name: 'Ella',
    category: 'HILL COUNTRY',
    region: 'Badulla District',
    tagline: 'Tea country and scenic trails',
    description:
      'A relaxed mountain village famous for the Nine Arches Bridge, Little Adam’s Peak sunrise hikes, and breathtaking train rides through tea plantations.',
    image: 'https://images.unsplash.com/photo-1566296314736-6eaac1ca0cb9?auto=format&fit=crop&w=900&q=80',
    showOnHome: false,
    isMonthlyPick: true,
    featuredMonth: 'December',
    bestMonths: ['December', 'January', 'February', 'March', 'April'],
    displayOrder: 4,
    isActive: true,
  },
  {
    name: 'Mirissa',
    category: 'COAST',
    region: 'Southern Province',
    tagline: 'Palm-lined beaches and sunsets',
    description:
      'Crescent-shaped tropical bay ideal for whale watching, Coconut Tree Hill viewpoints, beginner surf waves, and beachfront seafood dinners.',
    image: 'https://images.unsplash.com/photo-1552465011-b4e21bf6e79a?auto=format&fit=crop&w=900&q=80',
    showOnHome: false,
    isMonthlyPick: true,
    featuredMonth: 'December',
    bestMonths: ['November', 'December', 'January', 'February', 'March', 'April'],
    displayOrder: 5,
    isActive: true,
  },
  {
    name: 'Nuwara Eliya',
    category: 'HILL COUNTRY',
    region: 'Central Province',
    tagline: 'Misty tea estates and highland gardens',
    description:
      'Known as Little England, featuring rolling emerald tea fields, Gregory Lake, strawberry farms, and cool crisp weather in December.',
    image: 'https://images.unsplash.com/photo-1546708973-b339540b5162?auto=format&fit=crop&w=900&q=80',
    showOnHome: false,
    isMonthlyPick: true,
    featuredMonth: 'December',
    bestMonths: ['December', 'January', 'February', 'March', 'April'],
    displayOrder: 6,
    isActive: true,
  },
  {
    name: 'Yala National Park',
    category: 'WILDLIFE',
    region: 'Hambantota District',
    tagline: 'Leopard safaris and coastal lagoons',
    description:
      'Sri Lanka’s premier wildlife sanctuary boasting one of the highest leopard densities in the world alongside elephants, sloth bears, and wild peacocks.',
    image: 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=900&q=80',
    showOnHome: false,
    isMonthlyPick: false,
    featuredMonth: 'January',
    bestMonths: ['January', 'February', 'March', 'April', 'May'],
    displayOrder: 7,
    isActive: true,
  },
  {
    name: 'Trincomalee',
    category: 'BEACH',
    region: 'Eastern Province',
    tagline: 'Turquoise bays and coral reefs',
    description:
      'Calm east-coast beaches at Nilaveli and Uppuveli, Pigeon Island snorkeling, and the dramatic clifftop Koneswaram Temple overlooking the Indian Ocean.',
    image: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=80',
    showOnHome: false,
    isMonthlyPick: false,
    featuredMonth: 'July',
    bestMonths: ['May', 'June', 'July', 'August', 'September'],
    displayOrder: 8,
    isActive: true,
  },
];

async function run() {
  await connectDB(process.env.MONGODB_URI);
  let inserted = 0;
  for (const p of SEED_PLACES) {
    const exists = await Place.findOne({ name: p.name });
    if (!exists) {
      await Place.create(p);
      inserted += 1;
    }
  }
  const total = await Place.countDocuments();
  console.log(`✅ Places seeded: ${inserted} added (${total} total in MongoDB)`);
  process.exit(0);
}

run().catch((err) => {
  console.error('❌ Seed failed:', err.message);
  process.exit(1);
});
