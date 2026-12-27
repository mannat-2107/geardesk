import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import auth from './routes/auth.js';
import items from './routes/items.js';
import bookings from './routes/bookings.js';
import stats from './routes/stats.js';
import students from './routes/students.js';
import { errorHandler } from './middleware/error.js';

const app = express();
app.set('trust proxy', 1);
const allowedOrigins = new Set(
  (process.env.CORS_ORIGINS ?? '').split(',').map((origin) => origin.trim()).filter(Boolean),
);
app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    callback(null, !origin || allowedOrigins.has(origin));
  },
}));
app.use(express.json());
app.use('/api/auth', auth);
app.use('/api/items', items);
app.use('/api/bookings', bookings);
app.use('/api/stats', stats);
app.use('/api/students', students);
app.use((req, res) => res.status(404).json({ message: 'Route not found' }));
app.use(errorHandler);
export default app;
