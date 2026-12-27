import mongoose from 'mongoose';

export default mongoose.model('User', new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ['student', 'admin'], default: 'student' },
  userType: { type: String, enum: ['student', 'faculty'], default: 'student' },
  department: { type: String, trim: true, maxlength: 100, default: '' },
  bookingCreationVersion: { type: Number, default: 0, select: false },
}, { timestamps: true }));
