import mongoose from 'mongoose';

export const AMENITIES = [
  'wifi',
  'parking',
  'pool',
  'restaurant',
  'ac',
  'gym',
  'spa',
  'bar',
  'room_service',
  'laundry',
  'airport_shuttle',
  'pet_friendly',
  'breakfast',
  'ev_charging',
  'family_rooms',
  'wheelchair_access',
];

const hotelSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    address: { type: String, default: '' },
    city: { type: String, default: '' },
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], required: true }, // [lng, lat]
    },
    stars: { type: Number, min: 1, max: 5, default: 3 },
    amenities: [{ type: String, enum: AMENITIES }],
    pricePerNight: { type: Number, default: 0 },
    currency: { type: String, default: 'LKR' },
    contact: {
      phone: { type: String, default: '' },
      email: { type: String, default: '' },
      website: { type: String, default: '' },
    },
    photos: [{ type: String }],
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

hotelSchema.index({ location: '2dsphere' });

hotelSchema.virtual('lat').get(function () {
  return this.location?.coordinates?.[1];
});
hotelSchema.virtual('lng').get(function () {
  return this.location?.coordinates?.[0];
});

export default mongoose.model('Hotel', hotelSchema);
