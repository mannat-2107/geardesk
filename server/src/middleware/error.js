import { ZodError } from 'zod';

export function errorHandler(err, req, res, next) {
  if (err instanceof ZodError) {
    const { path, message } = err.issues[0];
    return res.status(400).json({ message: `${path.join('.')}: ${message}` });
  }
  if (err instanceof RangeError || err.name === 'CastError') {
    return res.status(400).json({ message: err.message });
  }
  if (err.code === 11000) {
    const message = err.keyPattern?.email ? 'Email already registered' : 'Item is already booked for those dates';
    return res.status(409).json({ message });
  }
  if (err.status) return res.status(err.status).json({ message: err.message });
  console.error(err);
  res.status(500).json({ message: 'Something went wrong' });
}
