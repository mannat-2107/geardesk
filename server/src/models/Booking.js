import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  item: { type: mongoose.Schema.Types.ObjectId, ref: 'Item', required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  unit: { type: Number, default: 1, min: 1 },
  days: { type: [String], required: true },
  purpose: { type: String, trim: true, maxlength: 300, default: '' },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected', 'cancelled', 'returned'],
    default: 'pending',
  },
  history: [{
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'cancelled', 'returned'],
      required: true,
    },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    changedAt: { type: Date, required: true },
    reason: { type: String, trim: true, maxlength: 500 },
  }],
  active: { type: Boolean, default: true }, // true while the dates are held
}, { timestamps: true });

// No two active bookings may share an item, unit, and day.
schema.index({ item: 1, unit: 1, days: 1 }, { unique: true, partialFilterExpression: { active: true } });

export default mongoose.model('Booking', schema);
