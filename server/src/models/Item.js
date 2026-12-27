import mongoose from 'mongoose';

export default mongoose.model('Item', new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  category: { type: String, required: true, trim: true },
  description: { type: String, trim: true, default: '' },
  imageUrl: {
    type: String,
    trim: true,
    default: '',
    maxlength: 120,
    match: [/^(?:|\/gear\/[a-z0-9][a-z0-9-]*\.(?:svg|png|jpe?g|webp))$/i, 'Image URL must point to a local gear image'],
  },
  condition: { type: String, enum: ['good', 'fair', 'damaged'], default: 'good' },
  status: { type: String, enum: ['available', 'maintenance'], default: 'available' },
  quantity: {
    type: Number,
    default: 1,
    min: 1,
    max: 50,
    validate: { validator: Number.isInteger, message: 'Quantity must be an integer' },
  },
  archived: { type: Boolean, default: false },
}, { timestamps: true }));
