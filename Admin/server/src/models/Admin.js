import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const adminSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, minlength: 6, select: false },
    phone: { type: String, default: '' },
    role: { type: String, enum: ['superadmin', 'admin'], default: 'admin' },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
    permissions: {
      threats: { type: String, enum: ['none', 'view', 'edit'], default: 'edit' },
      hotels: { type: String, enum: ['none', 'view', 'edit'], default: 'edit' },
      liveMap: { type: String, enum: ['none', 'view'], default: 'view' },
      stats: { type: String, enum: ['none', 'view'], default: 'view' },
      users: { type: String, enum: ['none', 'view', 'edit'], default: 'none' },
    },
    bio: { type: String, default: '' },
    avatar: { type: String, default: '' },
    lastLogin: { type: Date },
  },
  { timestamps: true }
);

adminSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 10);
});

adminSchema.methods.comparePassword = function (plain) {
  return bcrypt.compare(plain, this.password);
};

export default mongoose.model('Admin', adminSchema);
