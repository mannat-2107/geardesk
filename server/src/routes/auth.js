import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { rateLimit } from 'express-rate-limit';
import User from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
const credentials = z.object({ email: z.string().email().toLowerCase(), password: z.string().min(8).max(72) });
const dummyPasswordHash = bcrypt.hashSync('invalid-user-password', 10);
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => res.status(429).json({ message: 'Too many authentication attempts. Try again later.' }),
});

const session = (user) => ({
  token: jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '1d' }),
  user: {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    userType: user.userType ?? 'student',
    department: user.department ?? '',
  },
});

router.post('/register', authLimiter, async (req, res) => {
  const data = credentials.extend({
    name: z.string().trim().min(2),
    userType: z.enum(['student', 'faculty']).default('student'),
    department: z.string().trim().max(100).optional().default(''),
  }).parse(req.body);
  const user = await User.create({
    ...data,
    role: 'student',
    password: await bcrypt.hash(data.password, 10),
  });
  res.status(201).json(session(user));
});

router.post('/login', authLimiter, async (req, res) => {
  const { email, password } = credentials.parse(req.body);
  const user = await User.findOne({ email }).select('+password');
  const passwordMatches = await bcrypt.compare(password, user?.password ?? dummyPasswordHash);
  if (!user || !passwordMatches) {
    return res.status(401).json({ message: 'Wrong email or password' });
  }
  res.json(session(user));
});

router.get('/me', requireAuth, async (req, res) => {
  const user = await User.findById(req.user.id).select('name email role userType department createdAt');
  if (!user) return res.status(404).json({ message: 'User not found' });
  res.json({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    userType: user.userType ?? 'student',
    department: user.department ?? '',
    createdAt: user.createdAt,
  });
});

export default router;
