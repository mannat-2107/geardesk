# GearDesk

Equipment booking and inventory management for campus labs and media desks. Built with **React + Vite + Lucide Icons** on the client and **Express + Mongoose + Zod** on the server.

## Features

- **Role-based portals & hash routing**
  - **Students & Faculty** (`role: "student"`, `userType: "student" | "faculty"`):
    - `#/student/home`: Active bookings, next return date, overdue warnings, and 30-day booking calendar with purpose field.
    - `#/student/browse`: Search, filter, and sort equipment with live `"X of Y available today"` counts.
    - `#/student/bookings`: Booking list with status filters, cancel action, and status history timeline.
    - `#/student/profile`: Account details (`userType`, `department`), and active/borrowed/overdue allowance metrics.
  - **Admins** (`role: "admin"`):
    - `#/admin/dashboard`: Real-time overview cards (`Total units`, `Units borrowed now`, `Pending requests`, `Overdue bookings`), CSS bar charts, and an interactive bookings table with `Approve`, `Reject` (with required reason), `Return`, filters, and search.
    - `#/admin/requests`: Full booking list with status filter, requester search, and formula-safe **CSV export**.
    - `#/admin/equipment`: Add, edit, and archive equipment with multi-unit `quantity` (1–50), condition, and maintenance status.
    - `#/admin/students`: Registered students/faculty list with booking counts and standing badges.
- **Multi-unit booking allocation**: Concurrent requests automatically allocate units `1..quantity` using a unique `{ item, unit, days }` index on active bookings.
- **Notifications bell**: Topbar bell refreshes every 30 seconds from `/api/bookings` for overdue items, recent status changes, and pending admin requests.
- **Security**: JWT auth, Zod validation, `helmet`, CORS origin allowlist, auth rate limiting, non-admin registration enforcement, and CSV formula-injection escaping.

## Prerequisites

- **Node.js 20+**
- **MongoDB Replica Set** (required for fair-use booking transactions)

## Environment Setup

Create `server/.env` (see `server/.env.example`):

```env
MONGO_URI=mongodb://127.0.0.1:27017/geardesk?replicaSet=rs0
JWT_SECRET=replace-with-a-long-random-secret
PORT=5000
CORS_ORIGINS=http://localhost:5173
SEED_PASSWORD=password123
```

## Running Locally

Install dependencies:

```bash
npm --prefix server install
npm --prefix client install
```

Seed demo data (Admin, Student, Faculty, and multi-unit equipment):

```bash
node --env-file=server/.env server/src/seed.js
```

Start the API and client dev servers:

```bash
npm --prefix server run dev
npm --prefix client run dev
```

Open **http://localhost:5173**.

## Demo Accounts

Default password is your `SEED_PASSWORD` (e.g. `password123` locally, or the password set when seeding Atlas):

- **Admin**: `admin@geardesk.test` — manages equipment, views all registered student/faculty accounts, and approves, rejects (with reason), or marks bookings returned across all accounts.
- **Student**: `student@geardesk.test`
- **Faculty**: `faculty@geardesk.test`

All registered student and faculty accounts share the same database, so any booking request they submit appears immediately in the admin **Dashboard**, **Requests**, and notifications bell for approval or rejection.

## Deployment

- **Database**: MongoDB Atlas (`geardesk` database).
- **API**: Render (`server` root directory, `npm start` → `node src/server.js`) at `https://geardesk.onrender.com`.
- **Client**: Vercel (`client` root directory, Vite preset), configured with `client/vercel.json` to rewrite `/api/:path*` to `https://geardesk.onrender.com/api/:path*`.

## Testing & Building

Run the server test suite (uses `mongodb-memory-server`):

```bash
npm --prefix server test
```

Build the client for production:

```bash
npm --prefix client run build
```
