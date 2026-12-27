import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from './models/User.js';
import Item from './models/Item.js';
import Booking from './models/Booking.js';
import { today, expandDays } from './services/days.js';

const password = process.env.SEED_PASSWORD;
if (!password || password.length < 8) throw new Error('Set SEED_PASSWORD (8+ characters)');
await mongoose.connect(process.env.MONGO_URI);
await Booking.updateMany({ unit: { $exists: false } }, { $set: { unit: 1 } });
await Booking.syncIndexes();

const upsert = (Model, filter, data) => Model.findOneAndUpdate(
  filter, { $setOnInsert: data }, { upsert: true, returnDocument: 'after' });
const hash = await bcrypt.hash(password, 10);
const addUser = (name, email, role, userType, department) =>
  upsert(User, { email }, { name, password: hash, role, userType, department });

const admin = await addUser('Demo Admin', 'admin@geardesk.test', 'admin', 'faculty', 'Administration');
const student = await addUser('Demo Student', 'student@geardesk.test', 'student', 'student', 'Computer Science');
const faculty = await addUser('Demo Faculty', 'faculty@geardesk.test', 'student', 'faculty', 'Physics');

const gear = [
  ['Canon DSLR', 'Photography', 3, '/gear/camera.svg'],
  ['Tripod', 'Photography', 5, '/gear/tripod.svg'],
  ['Wacom Tablet', 'Design', 2, '/gear/tablet.svg'],
  ['Projector', 'Presentation', 2, '/gear/projector.svg'],
  ['Zoom Recorder', 'Audio', 4, '/gear/recorder.svg'],
  ['Arduino Kit', 'Electronics', 6, '/gear/electronics.svg'],
];
const items = [];
for (const [name, category, quantity, imageUrl] of gear) {
  items.push(await Item.findOneAndUpdate(
    { name },
    { $setOnInsert: { category, quantity }, $set: { imageUrl } },
    { upsert: true, returnDocument: 'after' },
  ));
}

const shift = (n) => new Date(Date.parse(`${today()}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const samples = [ // user, itemIndex, start, end, status, purpose
  [student, 0, 2, 4, 'pending', 'Documentary class project'],
  [student, 1, 0, 1, 'approved', 'Studio timelapse'],
  [student, 2, -5, -3, 'approved', 'Digital illustration assignment'],
  [student, 3, -10, -8, 'returned', 'Club demo night'],
  [faculty, 4, 1, 3, 'pending', 'Physics lecture recording'],
];
for (const [requester, i, from, to, status, purpose] of samples) {
  const filter = { item: items[i].id, user: requester.id };
  if (await Booking.exists(filter)) continue;
  await Booking.create({
    ...filter,
    unit: 1,
    purpose,
    days: expandDays(shift(from), shift(to)),
    status,
    active: ['pending', 'approved'].includes(status),
    history: [
      { status: 'pending', changedBy: requester._id, changedAt: new Date() },
      ...(status !== 'pending'
        ? [{ status, changedBy: admin._id, changedAt: new Date() }]
        : []),
    ],
  });
}

console.log('Demo data ready');
await mongoose.disconnect();
