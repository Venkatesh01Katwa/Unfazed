# Unfazed

A SaaS platform for therapists in India to manage their private practice end-to-end.

## Project Structure

```
Major_Project/
├── unfazed-backend/    # Node.js + Express API
├── unfazed-frontend/   # React + Vite frontend
└── README.md
```

## Quick Start

### Backend
```bash
cd unfazed-backend
cp .env.example .env    # Edit with your MongoDB URI
npm run dev
```

### Frontend
```bash
cd unfazed-frontend
cp .env.example .env
npm run dev
```

## Tech Stack

- **Frontend:** React, Vite, Tailwind CSS
- **Backend:** Node.js, Express, MongoDB/Mongoose
- **Auth:** JWT (HTTP-only cookies), bcryptjs
- **Payments:** Razorpay (test mode)
- **Real-time:** Socket.io
- **Charts:** Recharts
- **Notes:** TipTap rich-text editor
"# Unfazed" 
