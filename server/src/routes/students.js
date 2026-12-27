import { Router } from 'express';
import Booking from '../models/Booking.js';
import User from '../models/User.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { today } from '../services/days.js';

const router = Router();

router.use(requireAuth, requireAdmin);

router.get('/', async (_req, res) => {
  const currentDay = today();
  const [students, bookingStats] = await Promise.all([
    User.find({ role: 'student' })
      .select('name email userType department createdAt')
      .sort('name')
      .lean(),
    Booking.aggregate([
      {
        $group: {
          _id: '$user',
          totalBookings: { $sum: 1 },
          pendingBookings: { $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] } },
          activeBookings: {
            $sum: { $cond: [{ $in: ['$status', ['pending', 'approved']] }, 1, 0] },
          },
          overdueBookings: {
            $sum: {
              $cond: [{
                $and: [
                  { $eq: ['$status', 'approved'] },
                  { $eq: ['$active', true] },
                  { $lt: [{ $arrayElemAt: ['$days', -1] }, currentDay] },
                ],
              }, 1, 0],
            },
          },
          returnedBookings: { $sum: { $cond: [{ $eq: ['$status', 'returned'] }, 1, 0] } },
        },
      },
    ]),
  ]);

  const statsByUser = new Map(bookingStats.map((entry) => [String(entry._id), entry]));

  res.json(students.map((student) => {
    const stats = statsByUser.get(String(student._id));
    return {
      _id: student._id,
      name: student.name,
      email: student.email,
      userType: student.userType ?? 'student',
      department: student.department ?? '',
      createdAt: student.createdAt,
      totalBookings: stats?.totalBookings ?? 0,
      pendingBookings: stats?.pendingBookings ?? 0,
      activeBookings: stats?.activeBookings ?? 0,
      overdueBookings: stats?.overdueBookings ?? 0,
      returnedBookings: stats?.returnedBookings ?? 0,
    };
  }));
});

export default router;
