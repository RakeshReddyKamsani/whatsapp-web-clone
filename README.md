# WhatsApp Web Clone — Demo Repository

This repository contains a runnable skeleton for the Full-Stack WhatsApp Web Clone task.

## What is included
- `server/` — Express + MongoDB backend with Socket.IO and a payload processor
- `client/` — Vite + React frontend that mimics WhatsApp Web UI
- `sample_payloads_instructions.txt` — how to populate `server/payloads` and run the processor

## Quick local run (development)
### 1) Setup MongoDB Atlas
Create a free cluster and get your connection string. Put it into `server/.env` (copy from `.env.sample`).

### 2) Run backend
```bash
cd server
npm install
# create .env with MONGO_URI and PORT if needed
npm run dev
```
Server default: `http://localhost:4000`

### 3) Seed DB with sample payloads
Put sample JSON payload files into `server/payloads/` (see sample_payloads_instructions.txt) and run:
```bash
node process_payloads.js
```

### 4) Run frontend
```bash
cd client
npm install
npm run dev
```
Frontend default: `http://localhost:5173`

### 5) Demo flows
- Frontend reads conversations from `GET /conversations`
- Click a conversation to open messages (calls `GET /conversations/:wa_id`)
- Use the compose box; `POST /messages` saves message to DB and emits Socket.IO event
- Use `POST /status` to simulate webhook status updates


## Deploy
- Backend: Render / Heroku / Render (set MONGO_URI env var). Ensure websockets allowed if using Socket.IO.
- Frontend: Vercel / Netlify. Set VITE_API_URL to your backend URL.

