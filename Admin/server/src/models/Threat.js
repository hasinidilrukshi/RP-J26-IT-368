import mongoose from 'mongoose';

export const THREAT_TYPES = [
  'landslide',
  'flood',
  'wildlife',
  'road_block',
  'protest',
  'accident',
  'weather',
  'crime',
  'other',
];
export const SEVERITIES = ['low', 'medium', 'high', 'critical'];

const threatSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    type: { type: String, enum: THREAT_TYPES, required: true },
    severity: { type: String, enum: SEVERITIES, default: 'medium' },
    // GeoJSON point -> lets the Flutter app run $near / $geoWithin queries along a route
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], required: true }, // [lng, lat]
    },
    address: { type: String, default: '' },
    radius: { type: Number, default: 500 }, // affected radius in meters
    image: { type: String, default: '' },
    status: { type: String, enum: ['active', 'resolved'], default: 'active' },
    source: { type: String, enum: ['admin', 'mobile_user'], default: 'admin' },
    approvalStatus: {
      type: String,
      enum: ['pending', 'approved', 'auto_approved', 'rejected'],
    },
    autoApproved: { type: Boolean, default: false },
    reportedBy: { type: mongoose.Schema.Types.Mixed, default: null },
    reporterName: { type: String, default: '' },
    reporterUsername: { type: String, default: '' },
    reporters: { type: [mongoose.Schema.Types.Mixed], default: [] },
    reportCount: { type: Number, default: 1 },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', default: null },
    reviewedAt: { type: Date, default: null },
    rejectionReason: { type: String, default: '' },
    startAt: { type: Date, default: Date.now },
    expiresAt: { type: Date },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

threatSchema.index({ location: '2dsphere' });
threatSchema.index({ status: 1, expiresAt: 1 });

threatSchema.virtual('lat').get(function () {
  return this.location?.coordinates?.[1];
});
threatSchema.virtual('lng').get(function () {
  return this.location?.coordinates?.[0];
});

export default mongoose.model('Threat', threatSchema);
