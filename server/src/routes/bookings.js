import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import Booking from '../models/Booking.js';
import Item from '../models/Item.js';
import User from '../models/User.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { expandDays, today } from '../services/days.js';

const router = Router();
const date = z.string().date();
const request = z.object({
  itemId: z.string(),
  start: date,
  end: date,
  purpose: z.string().trim().max(300).optional().default(''),
});

function csvCell(value) {
  const text = String(value ?? '');
  const safe = /^[\t\r ]*[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

// Allowed status changes: who may make them, and from which status.
const transitions = {
  approved: { from: ['pending'], admin: true },
  rejected: { from: ['pending'], admin: true },
  returned: { from: ['approved'], admin: true },
  cancelled: { from: ['pending', 'approved'], admin: false },
};

function conflict(message) {
  const error = new Error(message);
  error.status = 409;
  return error;
}

function isUnitConflict(err) {
  if (err?.code !== 11000) return false;
  const keys = err.keyPattern ? Object.keys(err.keyPattern) : [];
  if (keys.length > 0) {
    return keys.includes('item') && keys.includes('unit') && keys.includes('days');
  }
  return String(err.message).includes('item_1_unit_1_days_1');
}

router.use(requireAuth);

router.get('/', async (req, res) => {
  const filter = req.user.role === 'admin' ? {} : { user: req.user.id };
  res.json(await Booking.find(filter)
    .populate('item', 'name category')
    .populate('user', 'name userType department')
    .populate('history.changedBy', 'name role')
    .sort('-createdAt'));
});

router.get('/export', requireAdmin, async (_req, res) => {
  const bookings = await Booking.find({})
    .populate('item', 'name category')
    .populate('user', 'name email userType department')
    .sort('-createdAt')
    .lean();

  const header = [
    'Booking ID',
    'Equipment',
    'Category',
    'Requester',
    'User Type',
    'Department',
    'Email',
    'Start Date',
    'End Date',
    'Status',
    'Purpose',
    'Rejection Reason',
    'Created At',
  ].map(csvCell).join(',');

  const rows = bookings.map((booking) => {
    const rejectionReason = booking.history
      ?.slice()
      .reverse()
      .find((entry) => entry.status === 'rejected' && entry.reason)?.reason ?? '';
    return [
      booking._id,
      booking.item?.name ?? '',
      booking.item?.category ?? '',
      booking.user?.name ?? '',
      booking.user?.userType ?? '',
      booking.user?.department ?? '',
      booking.user?.email ?? '',
      booking.days?.[0] ?? '',
      booking.days?.at(-1) ?? '',
      booking.status,
      booking.purpose ?? '',
      rejectionReason,
      booking.createdAt ? new Date(booking.createdAt).toISOString() : '',
    ].map(csvCell).join(',');
  });

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="geardesk-bookings.csv"');
  res.send([header, ...rows].join('\r\n'));
});

router.post('/', async (req, res) => {
  const { itemId, start, end, purpose } = request.parse(req.body);
  if (start < today()) throw new RangeError('Start date is in the past');
  const days = expandDays(start, end);
  const item = await Item.findById(itemId);
  if (!item) return res.status(404).json({ message: 'Item not found' });
  if (item.archived || item.status !== 'available') {
    return res.status(409).json({ message: 'Item is not available for booking' });
  }

  const quantity = item.quantity ?? 1;
  const bookingData = {
    item: itemId,
    user: req.user.id,
    days,
    purpose,
    history: [{ status: 'pending', changedBy: req.user.id, changedAt: new Date() }],
  };
  let booking;

  for (let unit = 1; unit <= quantity; unit += 1) {
    try {
      if (req.user.role !== 'student') {
        [booking] = await Booking.create([{ ...bookingData, unit }]);
      } else {
        const session = await mongoose.startSession();
        try {
          await session.withTransaction(async () => {
            const serialized = await User.updateOne(
              { _id: req.user.id },
              { $inc: { bookingCreationVersion: 1 } },
              { session },
            );
            if (!serialized.matchedCount) {
              const error = new Error('Please log in');
              error.status = 401;
              throw error;
            }

            const activeCount = await Booking.countDocuments({
              user: req.user.id,
              status: { $in: ['pending', 'approved'] },
            }).session(session);
            const overdue = await Booking.exists({
              user: req.user.id,
              status: 'approved',
              active: true,
              $expr: { $lt: [{ $arrayElemAt: ['$days', -1] }, today()] },
            }).session(session);

            if (overdue) throw conflict('You cannot request equipment while you have an overdue booking');
            if (activeCount >= 3) throw conflict('Students may have at most 3 pending or approved bookings');

            [booking] = await Booking.create([{ ...bookingData, unit }], { session });
          });
        } finally {
          await session.endSession();
        }
      }
      break;
    } catch (err) {
      if (isUnitConflict(err)) {
        if (unit === quantity) throw conflict('Item is already booked for those dates');
        continue;
      }
      throw err;
    }
  }

  res.status(201).json(booking);
});

router.patch('/:id', async (req, res) => {
  const { status, reason } = z.object({
    status: z.enum(Object.keys(transitions)),
    reason: z.string().trim().min(1).max(500).optional(),
  }).parse(req.body);
  const rule = transitions[status];
  const isAdmin = req.user.role === 'admin';
  if (rule.admin && !isAdmin) return res.status(403).json({ message: 'Admins only' });
  if (status === 'rejected' && !reason) {
    return res.status(400).json({ message: 'A reason is required to reject a booking' });
  }

  const filter = { _id: req.params.id, status: { $in: rule.from } };
  if (!isAdmin) filter.user = req.user.id;
  const booking = await Booking.findOneAndUpdate(
    filter,
    {
      status,
      active: status === 'approved',
      $push: {
        history: {
          status,
          changedBy: req.user.id,
          changedAt: new Date(),
          ...(reason && { reason }),
        },
      },
    },
    { new: true },
  );
  if (!booking) return res.status(409).json({ message: 'Booking cannot be changed to that status' });
  res.json(booking);
});

export default router;
