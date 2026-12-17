import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const mobileUserSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      sparse: true,
      lowercase: true,
      trim: true,
    },
    name: { type: String, trim: true },
    fullName: { type: String, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: { type: String, required: true, minlength: 6, select: false },
    phone: { type: String, default: '', trim: true },
    country: { type: String, default: '', trim: true },
    avatar: { type: String, default: '' },
    device: { type: String, default: 'Android' },
    status: { type: String, enum: ['active', 'disabled'], default: 'active' },
    disabled: { type: Boolean, default: false },
    disabledReason: { type: String, default: '', trim: true },
    disabledAt: { type: Date, default: null },
    passwordResetAt: { type: Date, default: null },
    mustChangePassword: { type: Boolean, default: false },
    lastLogin: { type: Date, default: null },
    created_at: { type: Date },
  },
  { timestamps: true, collection: 'users', strict: false }
);

mobileUserSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 10);
});

mobileUserSchema.methods.comparePassword = function (plain) {
  return bcrypt.compare(plain, this.password);
};

export default mongoose.model('MobileUser', mobileUserSchema);
