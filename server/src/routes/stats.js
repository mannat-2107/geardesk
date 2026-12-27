import { Router } from 'express';
import Booking from '../models/Booking.js';
import Item from '../models/Item.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { today } from '../services/days.js';

const router = Router();

router.use(requireAuth, requireAdmin);

router.get('/', async (req, res) => {
  const currentDay = today();
  const [countsResult, topItems, categories, totalItems, totalUnitsResult] = await Promise.all([
    Booking.aggregate([
      {
        $group: {
          _id: null,
          pending: { $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] } },
          borrowed: {
            $sum: {
              $cond: [{
                $and: [
                  { $eq: ['$status', 'approved'] },
                  { $eq: ['$active', true] },
                  { $lte: [{ $arrayElemAt: ['$days', 0] }, currentDay] },
                  { $gte: [{ $arrayElemAt: ['$days', -1] }, currentDay] },
                ],
              }, 1, 0],
            },
          },
          overdue: {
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
        },
      },
      { $project: { _id: 0, pending: 1, borrowed: 1, overdue: 1 } },
    ]),
    Booking.aggregate([
      { $group: { _id: '$item', count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: Item.collection.name,
          localField: '_id',
          foreignField: '_id',
          as: 'item',
        },
      },
      { $unwind: { path: '$item', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 0,
          itemId: '$_id',
          name: { $ifNull: ['$item.name', 'Unknown item'] },
          count: 1,
        },
      },
    ]),
    Booking.aggregate([
      {
        $lookup: {
          from: Item.collection.name,
          localField: 'item',
          foreignField: '_id',
          as: 'item',
        },
      },
      { $unwind: { path: '$item', preserveNullAndEmptyArrays: true } },
      {
        $group: {
          _id: { $ifNull: ['$item.category', 'Uncategorized'] },
          count: { $sum: 1 },
        },
      },
      { $project: { _id: 0, category: '$_id', count: 1 } },
      { $sort: { count: -1, category: 1 } },
    ]),
    Item.countDocuments({ archived: { $ne: true } }),
    Item.aggregate([
      { $match: { archived: { $ne: true } } },
      { $group: { _id: null, totalUnits: { $sum: { $ifNull: ['$quantity', 1] } } } },
    ]),
  ]);

  res.json({
    counts: countsResult[0] ?? { pending: 0, borrowed: 0, overdue: 0 },
    totalItems,
    totalUnits: totalUnitsResult[0]?.totalUnits ?? 0,
    topItems,
    categories,
  });
});

export default router;
