import mongoose from 'mongoose';
import app from './app.js';
import Booking from './models/Booking.js';

const { MONGO_URI, JWT_SECRET, PORT = 5000 } = process.env;
if (!MONGO_URI || !JWT_SECRET) throw new Error('Set MONGO_URI and JWT_SECRET in .env');

await mongoose.connect(MONGO_URI);
const hello = await mongoose.connection.db.admin().command({ hello: 1 });
if (!hello.setName && hello.msg !== 'isdbgrid') {
  throw new Error('Fair-use booking limits require a MongoDB replica set or sharded cluster');
}
await Booking.updateMany({ unit: { $exists: false } }, { $set: { unit: 1 } });
await Booking.syncIndexes(); // ensure old index is replaced and clash-prevention index exists before requests arrive
app.listen(PORT, () => console.log(`API on http://localhost:${PORT}`));
