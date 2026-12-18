import mongoose from 'mongoose';

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    slug: { type: String, required: true, trim: true, lowercase: true, unique: true },
    subtitle: { type: String, required: true, trim: true },
    image: { type: String, default: '' },
    bgColor: { type: String, default: '#E1EFEA', trim: true },
    textColor: { type: String, default: '#164A3E', trim: true },
    displayOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
  },
  { timestamps: true }
);

categorySchema.index({ displayOrder: 1, createdAt: 1 });

export default mongoose.model('Category', categorySchema);
