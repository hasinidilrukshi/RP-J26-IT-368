import mongoose from 'mongoose';

export const PLACE_CATEGORIES = [
  'OLD TOWN',
  'ROCK FORT',
  'CULTURE',
  'HILL COUNTRY',
  'COAST',
  'WILDLIFE',
  'BEACH',
  'HERITAGE',
  'NATURE',
];

export const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const placeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true, uppercase: true, default: 'CULTURE' },
    region: { type: String, required: true, trim: true },
    tagline: { type: String, default: '', trim: true },
    description: { type: String, default: '', trim: true },
    image: { type: String, default: '' },
    // Mobile app placement controls
    showOnHome: { type: Boolean, default: false },
    isMonthlyPick: { type: Boolean, default: false },
    featuredMonth: { type: String, enum: MONTHS, default: 'December' },
    bestMonths: [{ type: String, enum: MONTHS }],
    displayOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
  },
  { timestamps: true }
);

placeSchema.index({ showOnHome: 1, displayOrder: 1 });
placeSchema.index({ isMonthlyPick: 1, featuredMonth: 1 });

export default mongoose.model('Place', placeSchema);
