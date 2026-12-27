import { Router } from 'express';
import { z } from 'zod';
import Item from '../models/Item.js';
import Booking from '../models/Booking.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { today } from '../services/days.js';

const DAY = 86_400_000;

function addDays(date, count) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + count * DAY).toISOString().slice(0, 10);
}

const router = Router();
const body = z.object({
  name: z.string().trim().min(2),
  category: z.string().trim().min(2),
  description: z.string().trim().max(500).default(''),
  imageUrl: z.union([
    z.literal(''),
    z.string().trim().max(120).regex(/^\/gear\/[a-z0-9][a-z0-9-]*\.(?:svg|png|jpe?g|webp)$/i),
  ]).default(''),
  condition: z.enum(['good', 'fair', 'damaged']).default('good'),
  status: z.enum(['available', 'maintenance']).default('available'),
  quantity: z.union([z.number(), z.string().min(1)]).pipe(z.coerce.number().int().min(1).max(50)).default(1),
});
const updates = body.partial().refine((item) => Object.keys(item).length > 0, {
  message: 'At least one item field is required',
});

router.use(requireAuth);
router.get('/', async (req, res) => {
  const currentDay = today();
  const filter = req.user.role === 'admin' ? {} : { archived: { $ne: true } };
  const [items, todayBookings] = await Promise.all([
    Item.find(filter).sort('name').lean(),
    Booking.aggregate([
      { $match: { active: true, days: currentDay } },
      { $group: { _id: '$item', units: { $addToSet: { $ifNull: ['$unit', 1] } } } },
    ]),
  ]);
  const bookedByItem = new Map(todayBookings.map((entry) => [String(entry._id), entry.units.length]));
  res.json(items.map((item) => {
    const total = item.quantity ?? 1;
    const booked = bookedByItem.get(String(item._id)) ?? 0;
    const freeToday = item.archived || item.status !== 'available' ? 0 : Math.max(0, total - booked);
    return { ...item, freeToday };
  }));
});
router.get('/:id/availability', async (req, res) => {
  const item = await Item.findById(req.params.id).select('quantity');
  if (!item) {
    return res.status(404).json({ message: 'Item not found' });
  }
  const currentDay = today();
  const nextThirty = Array.from({ length: 30 }, (_, index) => addDays(currentDay, index));
  const bookings = await Booking.find(
    { item: req.params.id, active: true, days: { $in: nextThirty } },
    { days: 1, unit: 1, _id: 0 },
  );
  const unitsPerDay = new Map();
  for (const booking of bookings) {
    for (const day of booking.days) {
      const units = unitsPerDay.get(day) ?? new Set();
      units.add(booking.unit ?? 1);
      unitsPerDay.set(day, units);
    }
  }
  const total = item.quantity ?? 1;
  const days = nextThirty.map((date) => {
    const booked = unitsPerDay.get(date)?.size ?? 0;
    return { date, total, free: Math.max(0, total - booked) };
  });
  res.json({ total, days });
});
router.post('/', requireAdmin, async (req, res) =>
  res.status(201).json(await Item.create(body.parse(req.body))));
router.patch('/:id', requireAdmin, async (req, res) => {
  const changes = updates.parse(req.body);
  if (changes.status === 'maintenance' && await Booking.exists({ item: req.params.id, active: true })) {
    return res.status(409).json({ message: 'Item has active bookings' });
  }
  if (changes.quantity !== undefined && await Booking.exists({
    item: req.params.id,
    active: true,
    unit: { $gt: changes.quantity },
  })) {
    return res.status(409).json({ message: 'Cannot lower quantity below an active booking unit' });
  }
  const item = await Item.findByIdAndUpdate(
    req.params.id,
    changes,
    { returnDocument: 'after', runValidators: true },
  );
  if (!item) return res.status(404).json({ message: 'Item not found' });
  res.json(item);
});
router.delete('/:id', requireAdmin, async (req, res) => {
  const item = await Item.findById(req.params.id);
  if (!item) return res.status(404).json({ message: 'Item not found' });
  if (await Booking.exists({ item: item._id, active: true })) {
    return res.status(409).json({ message: 'Item has active bookings' });
  }
  item.archived = true;
  await item.save();
  res.json(item);
});

export default router;
