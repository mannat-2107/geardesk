<div align="center">

# 🎒 GearDesk

**Book the kit. Skip the clash.**

Equipment booking and inventory management for campus labs and media desks.

[![React](https://img.shields.io/badge/React-20232A?logo=react&logoColor=61DAFB)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-47A248?logo=mongodb&logoColor=white)](https://www.mongodb.com/)

[🚀 Live Demo](https://geardesk-five.vercel.app/)

</div>

> ⏳ The API runs on a free server, so the first request may take about a minute.

## 🎯 The problem

Shared equipment tracked through chats and spreadsheets gets double-booked or returned late. GearDesk puts requests, approvals and availability in one place.

## ✨ Features

| 🎓 Students and faculty | 🛡️ Admins |
| :--- | :--- |
| Search and filter equipment | Dashboard with units, borrowed, pending and overdue counts |
| See units free over 30 days | Approve, reject with a reason, and mark returned |
| Request up to 14 days, with a purpose | Add, edit and archive equipment |
| Track status history and cancel requests | View registered students and faculty |
| Profile and overdue warnings | Export bookings to CSV |

Both roles get in-app notifications.

### Booking rules

- Each item can have 1 to 50 units.
- Students and faculty can hold at most 3 pending or approved bookings.
- An overdue booking blocks new requests.

**Security**: JWT login, hashed passwords, server-side role checks, Zod validation, Helmet, CORS allowlist, login rate limiting and CSV formula-injection protection.

## 🛠️ Tech stack

| Layer | Tools |
| :--- | :--- |
| Frontend | React, Vite, Lucide icons |
| Backend | Node.js, Express 5, Zod, JWT, bcryptjs |
| Database | MongoDB, Mongoose |
| Testing | `node:test`, Supertest, `mongodb-memory-server` |
| Hosting | Vercel, Render, MongoDB Atlas |

## 🏗️ Architecture

```mermaid
flowchart LR
  A[React app on Vercel] -->|/api| B[Express API on Render]
  B --> C[(MongoDB Atlas)]
```

- `client/src` — React screens and components
- `server/src/routes` — API endpoints
- `server/src/models` — `User`, `Item`, `Booking`
- `server/src/middleware` — Auth and error handling
- `server/tests` — API and date tests

**How double booking is prevented**: a unique index on `{ item, unit, days }`, applied to active bookings, means one unit can't be held twice for the same day. The API tries each unit in turn and returns `409` when all are taken. Student booking limits are checked inside a transaction.

## 🔌 API

| Method | Endpoint | Access |
| :--- | :--- | :--- |
| `POST` | `/api/auth/register`, `/api/auth/login` | Public |
| `GET` | `/api/auth/me`, `/api/items`, `/api/items/:id/availability` | Logged in |
| `POST`, `PATCH`, `DELETE` | `/api/items`, `/api/items/:id` | Admin |
| `GET`, `POST` | `/api/bookings` | Logged in |
| `PATCH` | `/api/bookings/:id` | Admin, or owner cancelling |
| `GET` | `/api/bookings/export`, `/api/stats`, `/api/students` | Admin |

## 🚀 Setup

You need **Node.js 20.19 or later** and a **MongoDB replica set** (MongoDB Atlas works). A standalone local server can't run the booking transaction.

```bash
git clone https://github.com/mannat-2107/geardesk.git
cd geardesk
npm --prefix server install
npm --prefix client install
```

Copy `server/.env.example` to `server/.env`, then set:

| Variable | Value |
| :--- | :--- |
| `MONGO_URI` | Your replica set or Atlas connection string |
| `JWT_SECRET` | A long random string |
| `CORS_ORIGINS` | `http://localhost:5173` |
| `SEED_PASSWORD` | Password for demo accounts |

## ▶️ Run

```bash
node --env-file=server/.env server/src/seed.js   # demo data
npm --prefix server run dev                       # terminal 1
npm --prefix client run dev                       # terminal 2
```

Open `http://localhost:5173`. Demo accounts are `admin@geardesk.test`, `student@geardesk.test` and `faculty@geardesk.test`.

## 🧪 Testing

```bash
npm --prefix server test
npm --prefix client run build
```

The 31 tests cover booking clashes, concurrent requests, role permissions, booking limits, availability, CSV safety and date rules.

## 📸 Screenshots

| Admin dashboard | Equipment |
| :---: | :---: |
| ![Admin dashboard](docs/admin.png) | ![Equipment](docs/browse.png) |

| My bookings | Refused booking |
| :---: | :---: |
| ![My bookings](docs/bookings.png) | ![Refused booking](docs/clash.png) |

## 🤖 AI development experience

I used the Code0 VS Code extension for development tasks. I also used Claude for planning, starter code, prompts, deployment help and drafting this README.

| Task | How Code0 helped | What I verified | Outcome |
| :--- | :--- | :--- | :--- |
| Deployment preparation | Updated the start script, added proxy trust and a Vercel rewrite | `npm --prefix server test` (31/31) and `vite build` | Deployed on Vercel and Render |
| Multi-unit inventory & neo-brutalist UI | Added `Item.quantity`, `Booking.unit`, `{ item, unit, days }` index, local `/gear/` SVGs, hanging tag cards and checkout tickets | Concurrency test (2 units, 3 simultaneous requests) and production client build | Concurrent bookings allocate units cleanly and return `409` when full |
| Role routing, CSV export & notifications | Built student/admin hash routes, `/api/students`, formula-safe CSV export and 30s notifications bell | Role-guard tests (`401`/`403`) and CSV injection test | Admin and student/faculty portals separated and verified |

## ⚠️ Known limitations

- No automated UI tests
- No email reminders or pagination
- Free hosting sleeps when idle
- Admin accounts are created by the seed script or directly in the database
- Login token is stored in the browser's `localStorage`
- Login rate limiting behind the hosting proxies has not been verified
