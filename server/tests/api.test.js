import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, test } from 'node:test';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import jwt from 'jsonwebtoken';
import request from 'supertest';

process.env.JWT_SECRET = 'api-test-secret';
process.env.CORS_ORIGINS = 'https://gear.example.test';

const [{ default: app }, { default: Booking }, { default: Item }, { default: User }, { today }] = await Promise.all([
  import('../src/app.js'),
  import('../src/models/Booking.js'),
  import('../src/models/Item.js'),
  import('../src/models/User.js'),
  import('../src/services/days.js'),
]);

let mongo;

function addDays(date, amount) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + amount * 86_400_000)
    .toISOString()
    .slice(0, 10);
}

async function registerStudent() {
  const response = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Test Student', email: 'student@example.test', password: 'password123' });
  assert.equal(response.status, 201);
  return response.body.token;
}

async function createItem() {
  return Item.create({ name: 'Camera', category: 'Electronics' });
}

async function createAdminToken() {
  const user = await User.create({
    name: 'Test Admin',
    email: 'admin@example.test',
    password: 'stored-hash',
    role: 'admin',
  });
  return jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET);
}

async function createStudentToken(name = 'Test Student', email = 'student@example.test') {
  const user = await User.create({
    name,
    email,
    password: 'stored-hash',
  });
  return jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET);
}

async function requestBooking(token, itemId, start, end = start) {
  return request(app)
    .post('/api/bookings')
    .set('Authorization', `Bearer ${token}`)
    .send({ itemId, start, end });
}

describe('API', () => {
  before(async () => {
    mongo = await MongoMemoryReplSet.create({
      replSet: { count: 1 },
      instanceOpts: [{ launchTimeout: 60_000 }],
    });
    await mongoose.connect(mongo.getUri());
    await Booking.init();
  });

  after(async () => {
    await mongoose.disconnect();
    await mongo.stop();
  });

  beforeEach(async () => {
    await Booking.deleteMany({});
    await Item.deleteMany({});
    await User.deleteMany({});
  });

  test('register returns 201', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Test Student', email: 'student@example.test', password: 'password123' });

    assert.equal(response.status, 201);
    assert.ok(response.body.token);
    assert.equal(response.body.user.role, 'student');
    assert.equal(response.body.user.userType, 'student');
    assert.equal(response.body.user.department, '');
  });

  test('register saves userType and department and never lets registration set admin', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Dr. Grace Hopper',
        email: 'grace@example.test',
        password: 'password123',
        userType: 'faculty',
        department: 'Computer Science',
        role: 'admin',
      });

    assert.equal(response.status, 201);
    assert.equal(response.body.user.role, 'student');
    assert.equal(response.body.user.userType, 'faculty');
    assert.equal(response.body.user.department, 'Computer Science');

    const saved = await User.findById(response.body.user.id);
    assert.equal(saved.role, 'student');
    assert.equal(saved.userType, 'faculty');
    assert.equal(saved.department, 'Computer Science');
  });

  test('overlapping booking returns 409', async () => {
    const token = await registerStudent();
    const item = await createItem();
    const start = addDays(today(), 1);
    const end = addDays(start, 1);

    assert.equal((await requestBooking(token, item.id, start, end)).status, 201);
    assert.equal((await requestBooking(token, item.id, start, end)).status, 409);
  });

  test('students are limited to three pending or approved bookings', async () => {
    const token = await registerStudent();
    const adminToken = await createAdminToken();
    const item = await createItem();
    const starts = [1, 2, 3, 4].map((days) => addDays(today(), days));
    const created = [];

    for (const start of starts.slice(0, 3)) {
      const response = await requestBooking(token, item.id, start);
      assert.equal(response.status, 201);
      created.push(response.body);
    }

    const approved = await request(app)
      .patch(`/api/bookings/${created[0]._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'approved' });
    assert.equal(approved.status, 200);
    assert.equal((await requestBooking(token, item.id, starts[3])).status, 409);

    const cancelled = await request(app)
      .patch(`/api/bookings/${created[0]._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'cancelled' });
    assert.equal(cancelled.status, 200);
    assert.equal((await requestBooking(token, item.id, starts[3])).status, 201);
  });

  test('concurrent student booking requests cannot exceed the three-booking limit', async () => {
    const token = await createStudentToken();
    const userId = jwt.decode(token).id;
    const occupiedItem = await Item.create([
      { name: 'Occupied Camera A', category: 'Electronics' },
      { name: 'Occupied Camera B', category: 'Electronics' },
    ]);
    const availableItems = await Item.create([
      { name: 'Available Camera A', category: 'Electronics' },
      { name: 'Available Camera B', category: 'Electronics' },
    ]);
    const currentDay = today();

    await Booking.create([
      { item: occupiedItem[0].id, user: userId, status: 'pending', days: [addDays(currentDay, 1)] },
      { item: occupiedItem[1].id, user: userId, status: 'approved', days: [addDays(currentDay, 2)] },
    ]);

    const responses = await Promise.all([
      requestBooking(token, availableItems[0].id, addDays(currentDay, 3)),
      requestBooking(token, availableItems[1].id, addDays(currentDay, 4)),
    ]);

    assert.deepEqual(responses.map((response) => response.status).sort(), [201, 409]);
    assert.equal(await Booking.countDocuments({
      user: userId,
      status: { $in: ['pending', 'approved'] },
    }), 3);
  });

  test('students with an overdue approved booking cannot submit new requests', async () => {
    const token = await createStudentToken();
    const userId = jwt.decode(token).id;
    const item = await createItem();
    const currentDay = today();

    await Booking.create({
      item: item.id,
      user: userId,
      status: 'approved',
      active: true,
      days: [addDays(currentDay, -1)],
    });

    const response = await requestBooking(token, item.id, addDays(currentDay, 1));
    assert.equal(response.status, 409);
    assert.match(response.body.message, /overdue/i);
  });

  test('past start date returns 400', async () => {
    const token = await registerStudent();
    const item = await createItem();
    const past = addDays(today(), -1);

    assert.equal((await requestBooking(token, item.id, past)).status, 400);
  });

  test('a student approving a booking returns 403', async () => {
    const token = await registerStudent();
    const item = await createItem();
    const start = addDays(today(), 1);
    const booking = await requestBooking(token, item.id, start);
    const response = await request(app)
      .patch(`/api/bookings/${booking.body._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'approved' });

    assert.equal(booking.status, 201);
    assert.equal(response.status, 403);
  });

  test('rejection requires a reason and students only receive their own status history', async () => {
    const adminToken = await createAdminToken();
    const ownerToken = await createStudentToken();
    const otherStudentToken = await createStudentToken('Other Student', 'other@example.test');
    const adminId = jwt.decode(adminToken).id;
    const item = await createItem();
    const ownerStart = addDays(today(), 1);
    const otherStart = addDays(today(), 2);
    const ownerBooking = await requestBooking(ownerToken, item.id, ownerStart);
    const otherBooking = await requestBooking(otherStudentToken, item.id, otherStart);

    const missingReason = await request(app)
      .patch(`/api/bookings/${ownerBooking.body._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'rejected' });
    assert.equal(missingReason.status, 400);

    const rejected = await request(app)
      .patch(`/api/bookings/${ownerBooking.body._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'rejected', reason: 'Equipment unavailable' });
    assert.equal(rejected.status, 200);
    assert.equal(rejected.body.history.at(-1).status, 'rejected');
    assert.equal(rejected.body.history.at(-1).reason, 'Equipment unavailable');
    assert.equal(rejected.body.history.at(-1).changedBy, adminId);
    assert.ok(rejected.body.history.at(-1).changedAt);

    const ownerBookings = await request(app)
      .get('/api/bookings')
      .set('Authorization', `Bearer ${ownerToken}`);
    const otherBookings = await request(app)
      .get('/api/bookings')
      .set('Authorization', `Bearer ${otherStudentToken}`);
    assert.deepEqual(ownerBookings.body.map((booking) => booking._id), [ownerBooking.body._id]);
    assert.deepEqual(otherBookings.body.map((booking) => booking._id), [otherBooking.body._id]);
    assert.deepEqual(
      ownerBookings.body[0].history.map((entry) => entry.status),
      ['pending', 'rejected'],
    );
    assert.equal(ownerBookings.body[0].history.at(-1).changedBy.name, 'Test Admin');
    assert.equal(ownerBookings.body[0].history.at(-1).reason, 'Equipment unavailable');
  });

  test('booking works again after cancel', async () => {
    const token = await registerStudent();
    const item = await createItem();
    const start = addDays(today(), 1);
    const first = await requestBooking(token, item.id, start);
    assert.equal(first.status, 201);

    const cancelled = await request(app)
      .patch(`/api/bookings/${first.body._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'cancelled' });
    assert.equal(cancelled.status, 200);

    assert.equal((await requestBooking(token, item.id, start)).status, 201);
  });

  test('availability returns 30 days with total and free units without exposing who booked', async () => {
    const token = await registerStudent();
    const item = await createItem();
    const start = addDays(today(), 1);
    await requestBooking(token, item.id, start);

    const response = await request(app)
      .get(`/api/items/${item.id}/availability`)
      .set('Authorization', `Bearer ${token}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.total, 1);
    assert.equal(response.body.days.length, 30);
    assert.equal(response.body.days[0].date, today());
    assert.deepEqual(response.body.days.find((entry) => entry.date === start), {
      date: start,
      total: 1,
      free: 0,
    });
    assert.equal(response.body.days.every((entry) =>
      Object.keys(entry).length === 3 && entry.user === undefined), true);
  });

  test('availability for a missing item returns 404', async () => {
    const token = await registerStudent();
    const missingId = new mongoose.Types.ObjectId().toString();
    const response = await request(app)
      .get(`/api/items/${missingId}/availability`)
      .set('Authorization', `Bearer ${token}`);

    assert.equal(response.status, 404);
  });

  test('admin stats aggregate counts, popular items, and categories', async () => {
    const adminToken = await createAdminToken();
    const camera = await Item.create({ name: 'Camera', category: 'Electronics' });
    const chair = await Item.create({ name: 'Chair', category: 'Furniture' });
    const otherItems = await Item.create(
      ['Projector', 'Tripod', 'Microscope', 'Screen']
        .map((name) => ({ name, category: 'Accessories' })),
    );
    const owner = new mongoose.Types.ObjectId();
    const currentDay = today();

    await Booking.create([
      { item: camera.id, user: owner, status: 'pending', days: [addDays(currentDay, 1)] },
      { item: camera.id, user: owner, status: 'approved', days: [currentDay] },
      { item: camera.id, user: owner, status: 'approved', days: [addDays(currentDay, -1)] },
      { item: chair.id, user: owner, status: 'pending', days: [addDays(currentDay, 2)] },
      { item: chair.id, user: owner, status: 'approved', days: [addDays(currentDay, 3)] },
      ...otherItems.map((item, index) => ({
        item: item.id,
        user: owner,
        status: 'rejected',
        active: false,
        days: [addDays(currentDay, index + 4)],
      })),
    ]);

    const response = await request(app)
      .get('/api/stats')
      .set('Authorization', `Bearer ${adminToken}`);

    assert.equal(response.status, 200);
    assert.deepEqual(response.body.counts, { pending: 2, borrowed: 1, overdue: 1 });
    assert.equal(response.body.totalUnits, 6);
    assert.equal(response.body.topItems.length, 5);
    assert.deepEqual(response.body.topItems.slice(0, 2).map(({ name, count }) => ({ name, count })), [
      { name: 'Camera', count: 3 },
      { name: 'Chair', count: 2 },
    ]);
    assert.ok(response.body.topItems.slice(2).every((item) => item.count === 1));
    assert.deepEqual(response.body.categories, [
      { category: 'Accessories', count: 4 },
      { category: 'Electronics', count: 3 },
      { category: 'Furniture', count: 2 },
    ]);
  });

  test('stats endpoint is admin-only', async () => {
    const studentToken = await createStudentToken();

    assert.equal((await request(app).get('/api/stats')).status, 401);
    assert.equal((await request(app)
      .get('/api/stats')
      .set('Authorization', `Bearer ${studentToken}`)).status, 403);
  });

  test('admin can edit items and active bookings prevent archive', async () => {
    const adminToken = await createAdminToken();
    const item = await createItem();
    const updated = await request(app)
      .patch(`/api/items/${item.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Updated Camera', category: 'Video' });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.name, 'Updated Camera');

    const studentToken = await registerStudent();
    const start = addDays(today(), 1);
    const booking = await requestBooking(studentToken, item.id, start);
    assert.equal(booking.status, 201);

    const blockedDelete = await request(app)
      .delete(`/api/items/${item.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(blockedDelete.status, 409);

    const blockedMaintenance = await request(app)
      .patch(`/api/items/${item.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'maintenance' });
    assert.equal(blockedMaintenance.status, 409);

    await request(app)
      .patch(`/api/bookings/${booking.body._id}`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ status: 'cancelled' });
    const deleted = await request(app)
      .delete(`/api/items/${item.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(deleted.status, 200);
    assert.equal(deleted.body.archived, true);

    const bookings = await request(app)
      .get('/api/bookings')
      .set('Authorization', `Bearer ${studentToken}`);
    assert.equal(bookings.body[0].item.name, 'Updated Camera');
  });

  test('students cannot create, edit, or delete equipment', async () => {
    const token = await createStudentToken();
    const item = await createItem();
    const headers = { Authorization: `Bearer ${token}` };

    assert.equal((await request(app).post('/api/items').set(headers).send({
      name: 'Projector',
      category: 'Display',
    })).status, 403);
    assert.equal((await request(app).patch(`/api/items/${item.id}`).set(headers).send({
      name: 'Updated Camera',
      category: 'Video',
    })).status, 403);
    assert.equal((await request(app).delete(`/api/items/${item.id}`).set(headers)).status, 403);
  });

  test('authentication rate limit returns JSON without limiting other routes', async () => {
    const user = await User.create({
      name: 'Test Student',
      email: 'student@example.test',
      password: 'stored-hash',
    });
    const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET);
    let response;
    for (let attempt = 0; attempt < 11; attempt += 1) {
      response = await request(app)
        .post('/api/auth/login')
        .send({ email: 'missing@example.test', password: 'password123' });
    }

    assert.equal(response.status, 429);
    assert.equal(typeof response.body.message, 'string');

    const items = await request(app).get('/api/items').set('Authorization', `Bearer ${token}`);
    assert.equal(items.status, 200);
  });

  test('Helmet headers and configured CORS origins are applied', async () => {
    const allowed = await request(app)
      .get('/api/items')
      .set('Origin', 'https://gear.example.test');
    const denied = await request(app)
      .get('/api/items')
      .set('Origin', 'https://untrusted.example.test');

    assert.equal(allowed.headers['access-control-allow-origin'], 'https://gear.example.test');
    assert.equal(denied.headers['access-control-allow-origin'], undefined);
    assert.equal(allowed.headers['x-content-type-options'], 'nosniff');
    assert.equal(allowed.headers['x-frame-options'], 'SAMEORIGIN');
  });

  test('item fields are validated and saved', async () => {
    const token = await createAdminToken();
    const created = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Projector',
        category: 'Display',
        description: 'Portable projector',
        imageUrl: '/gear/projector.svg',
        condition: 'fair',
        status: 'available',
      });

    assert.equal(created.status, 201);
    assert.equal(created.body.description, 'Portable projector');
    assert.equal(created.body.imageUrl, '/gear/projector.svg');
    assert.equal(created.body.condition, 'fair');
    assert.equal(created.body.status, 'available');

    const updatedImage = await request(app)
      .patch(`/api/items/${created.body._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ imageUrl: '/gear/tablet.svg' });
    assert.equal(updatedImage.status, 200);
    assert.equal(updatedImage.body.imageUrl, '/gear/tablet.svg');

    const invalid = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Screen', category: 'Display', condition: 'poor' });
    assert.equal(invalid.status, 400);

    const externalImage = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'External Screen', category: 'Display', imageUrl: 'https://example.test/gear.svg' });
    assert.equal(externalImage.status, 400);

    const invalidLocalPath = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Invalid Screen', category: 'Display', imageUrl: '/gear/../secret.svg' });
    assert.equal(invalidLocalPath.status, 400);

    const invalidUpdate = await request(app)
      .patch(`/api/items/${created.body._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ imageUrl: 'https://example.test/gear.svg' });
    assert.equal(invalidUpdate.status, 400);
  });

  test('maintenance and archived items reject bookings', async () => {
    const adminToken = await createAdminToken();
    const studentToken = await createStudentToken();
    const item = await createItem();
    const start = addDays(today(), 1);

    const maintenance = await request(app)
      .patch(`/api/items/${item.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'maintenance' });
    assert.equal(maintenance.status, 200);
    assert.equal((await requestBooking(studentToken, item.id, start)).status, 409);

    await request(app)
      .delete(`/api/items/${item.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal((await requestBooking(studentToken, item.id, start)).status, 409);

    const studentItems = await request(app)
      .get('/api/items')
      .set('Authorization', `Bearer ${studentToken}`);
    const adminItems = await request(app)
      .get('/api/items')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(studentItems.body.length, 0);
    assert.equal(adminItems.body[0].archived, true);
  });

  test('students endpoint is admin-only and returns student booking summaries', async () => {
    const adminToken = await createAdminToken();
    const studentToken = await createStudentToken();

    assert.equal((await request(app).get('/api/students')).status, 401);
    assert.equal((await request(app)
      .get('/api/students')
      .set('Authorization', `Bearer ${studentToken}`)).status, 403);

    const student = await User.create({
      name: 'Ada Lovelace',
      email: 'ada@example.test',
      password: 'stored-hash',
      role: 'student',
    });
    const item = await createItem();
    const currentDay = today();
    await Booking.create([
      { item: item.id, user: student.id, status: 'pending', days: [addDays(currentDay, 1)] },
      { item: item.id, user: student.id, status: 'approved', days: [addDays(currentDay, -1)] },
      { item: item.id, user: student.id, status: 'returned', active: false, days: [addDays(currentDay, -2)] },
    ]);

    const response = await request(app)
      .get('/api/students')
      .set('Authorization', `Bearer ${adminToken}`);

    assert.equal(response.status, 200);
    const ada = response.body.find((entry) => entry.email === 'ada@example.test');
    assert.ok(ada);
    assert.equal(ada.password, undefined);
    assert.equal(ada.totalBookings, 3);
    assert.equal(ada.pendingBookings, 1);
    assert.equal(ada.activeBookings, 2);
    assert.equal(ada.overdueBookings, 1);
    assert.equal(ada.returnedBookings, 1);
  });

  test('auth me endpoint requires authentication and returns current user', async () => {
    assert.equal((await request(app).get('/api/auth/me')).status, 401);
    const token = await createStudentToken();
    const response = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(response.status, 200);
    assert.equal(response.body.role, 'student');
    assert.equal(typeof response.body.email, 'string');
  });

  test('booking purpose is validated with Zod and CSV export prevents formula injection', async () => {
    const adminToken = await createAdminToken();
    const studentToken = await createStudentToken();
    const item = await createItem();
    const start = addDays(today(), 1);

    const tooLong = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ itemId: item.id, start, end: start, purpose: 'x'.repeat(301) });
    assert.equal(tooLong.status, 400);

    const created = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ itemId: item.id, start, end: start, purpose: '=CMD("calc")' });
    assert.equal(created.status, 201);
    assert.equal(created.body.purpose, '=CMD("calc")');

    await request(app)
      .patch(`/api/bookings/${created.body._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'rejected', reason: '+1+1' });

    assert.equal((await request(app).get('/api/bookings/export')).status, 401);
    assert.equal((await request(app)
      .get('/api/bookings/export')
      .set('Authorization', `Bearer ${studentToken}`)).status, 403);

    const csvRes = await request(app)
      .get('/api/bookings/export')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(csvRes.status, 200);
    assert.match(csvRes.headers['content-type'], /text\/csv/);
    assert.ok(csvRes.text.includes('"\'=CMD(""calc"")"'));
    assert.ok(csvRes.text.includes('"\'+1+1"'));
  });

  test('two units with three simultaneous requests: two succeed, one gets 409, and quantity cannot drop below active unit', async () => {
    const adminToken = await createAdminToken();
    const students = await User.create([
      { name: 'Student 1', email: 's1@example.test', password: 'stored-hash', role: 'student' },
      { name: 'Student 2', email: 's2@example.test', password: 'stored-hash', role: 'student' },
      { name: 'Student 3', email: 's3@example.test', password: 'stored-hash', role: 'student' },
    ]);
    const studentTokens = students.map((user) =>
      jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET));

    const itemRes = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Multi-Unit Mic', category: 'Audio', quantity: 2 });
    assert.equal(itemRes.status, 201);
    assert.equal(itemRes.body.quantity, 2);

    const start = addDays(today(), 2);
    const responses = await Promise.all(
      studentTokens.map((token) => requestBooking(token, itemRes.body._id, start)),
    );

    const statuses = responses.map((res) => res.status).sort();
    assert.deepEqual(statuses, [201, 201, 409]);

    const units = responses
      .filter((res) => res.status === 201)
      .map((res) => res.body.unit)
      .sort();
    assert.deepEqual(units, [1, 2]);

    const lowerRes = await request(app)
      .patch(`/api/items/${itemRes.body._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ quantity: 1 });
    assert.equal(lowerRes.status, 409);

    const availRes = await request(app)
      .get(`/api/items/${itemRes.body._id}/availability`)
      .set('Authorization', `Bearer ${studentTokens[0]}`);
    assert.equal(availRes.status, 200);
    assert.equal(availRes.body.total, 2);
    assert.equal(availRes.body.days.length, 30);
    assert.deepEqual(availRes.body.days.find((entry) => entry.date === start), {
      date: start,
      total: 2,
      free: 0,
    });
    assert.deepEqual(availRes.body.days.find((entry) => entry.date === today()), {
      date: today(),
      total: 2,
      free: 2,
    });
  });

  test('migration sets unit=1 on old bookings and syncIndexes replaces old index', async () => {
    const item = await createItem();
    const userId = new mongoose.Types.ObjectId();
    const start = addDays(today(), 5);
    await Booking.collection.insertOne({
      item: item._id,
      user: userId,
      days: [start],
      status: 'pending',
      active: true,
    });

    await Booking.updateMany({ unit: { $exists: false } }, { $set: { unit: 1 } });
    await Booking.syncIndexes();

    const migrated = await Booking.findOne({ item: item._id, user: userId });
    assert.equal(migrated.unit, 1);

    const indexes = await Booking.collection.indexes();
    assert.ok(indexes.some((idx) => idx.key.item === 1 && idx.key.unit === 1 && idx.key.days === 1));
    assert.ok(!indexes.some((idx) => idx.key.item === 1 && idx.key.days === 1 && !idx.key.unit));
  });

  test('admin bookings include requester name, userType, and department', async () => {
    const adminToken = await createAdminToken();
    const faculty = await User.create({
      name: 'Prof. Turing',
      email: 'turing@example.test',
      password: 'stored-hash',
      role: 'student',
      userType: 'faculty',
      department: 'Mathematics',
    });
    const facultyToken = jwt.sign({ id: faculty.id, role: faculty.role }, process.env.JWT_SECRET);
    const item = await createItem();
    await requestBooking(facultyToken, item.id, addDays(today(), 1));

    const res = await request(app)
      .get('/api/bookings')
      .set('Authorization', `Bearer ${adminToken}`);

    assert.equal(res.status, 200);
    assert.equal(res.body[0].user.name, 'Prof. Turing');
    assert.equal(res.body[0].user.userType, 'faculty');
    assert.equal(res.body[0].user.department, 'Mathematics');
  });

  test('end-to-end flows work for admin, student, and faculty', async () => {
    const adminToken = await createAdminToken();
    const [student, faculty] = await User.create([
      { name: 'E2E Student', email: 'e2e-s@example.test', password: 'stored-hash', role: 'student', userType: 'student', department: 'CS' },
      { name: 'E2E Faculty', email: 'e2e-f@example.test', password: 'stored-hash', role: 'student', userType: 'faculty', department: 'Physics' },
    ]);
    const studentToken = jwt.sign({ id: student.id, role: student.role }, process.env.JWT_SECRET);
    const facultyToken = jwt.sign({ id: faculty.id, role: faculty.role }, process.env.JWT_SECRET);

    const createdItem = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Oscilloscope', category: 'Electronics', quantity: 2 });
    assert.equal(createdItem.status, 201);

    const day = addDays(today(), 1);
    const sBooking = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ itemId: createdItem.body._id, start: day, end: day, purpose: 'Lab 1' });
    const fBooking = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({ itemId: createdItem.body._id, start: day, end: day, purpose: 'Demo' });
    assert.equal(sBooking.status, 201);
    assert.equal(fBooking.status, 201);

    assert.equal((await request(app)
      .patch(`/api/bookings/${sBooking.body._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'approved' })).status, 200);
    assert.equal((await request(app)
      .patch(`/api/bookings/${sBooking.body._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'returned' })).status, 200);
    assert.equal((await request(app)
      .patch(`/api/bookings/${fBooking.body._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'rejected', reason: 'Maintenance scheduled' })).status, 200);

    const stats = await request(app).get('/api/stats').set('Authorization', `Bearer ${adminToken}`);
    assert.equal(stats.status, 200);
    assert.equal(stats.body.totalUnits, 2);
    assert.equal(stats.body.counts.pending, 0);
  });

  test('item imageUrl accepts local /gear/ paths and rejects external hotlinks', async () => {
    const adminToken = await createAdminToken();

    const valid = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'DSLR', category: 'Photography', imageUrl: '/gear/camera.svg' });
    assert.equal(valid.status, 201);
    assert.equal(valid.body.imageUrl, '/gear/camera.svg');

    const hotlink = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Hotlinked', category: 'Photography', imageUrl: 'https://example.com/camera.png' });
    assert.equal(hotlink.status, 400);
  });
});
