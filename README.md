# Hearthboard — Family Kitchen Dashboard

A local-first family calendar and chore command center built from the Hearthboard Stitch design system, designed to run on a Mini PC (Windows/Linux) or Mac Mini and sync live across kitchen tablets and phones on your home Wi-Fi.

> **Vibe Coded App** — UI designed with **Google Stitch** and vibe-coded in **OpenCode** using **Gemini Argon 4** (`opencode-go/geminiargon4`).

## Features
- **Interactive Family Calendar** with Month & Week views, color-coded member filters, and live midnight rollover.
- **Chores & Recurring Tasks** supporting One-time, Daily, Weekdays (Mon–Fri), Weekly (pick specific days), and Monthly chores with per-day completion tracking, plus an optional end date or number of times for any repeating chore.
- **Welcome Setup Wizard** on first launch for parents to name the household, create 1 or 2 parents with individual 4-digit PIN codes, and add child members.
- **Dedicated Parent Admin Page** where unlocked parents can add, edit, or remove children and up to 2 parents (including updating each parent's individual PIN code) and customize household board details.
- **Notes on Chores and Events** with up to four lines each, shown on the board with line breaks kept.
- **Parent Admin Mode** protected by each parent's hashed 4-digit PIN for creating, editing, and deleting tasks, events, and family members—while kids can check off chores freely without unlocking.
- **Bilingual (`ES | EN`)** with Spanish as the default language and one-tap switching between Spanish and English.
- **Light & Dark Mode** using the Hearthboard design system palettes, with bundled offline fonts and icons.
- **SQLite + Live Home Wi-Fi Sync** powered by Node's built-in `node:sqlite` (zero native C++ build tools needed) and Server-Sent Events (`/api/stream`).

## Requirements
- **Node.js 22.13+ or 24+/26+ LTS** (includes built-in `node:sqlite`).

## Quick Start

### Development (hot reload)
```bash
npm install
npm run dev
```
- Frontend dev server: `http://localhost:5173`
- API server: `http://localhost:3000`

### Production (Mini PC / Mac Mini)
```bash
npm install
npm run build
npm start
```
The server starts on `http://localhost:3000` and logs your home LAN address (for example, `http://192.168.1.42:3000`) so you can open it on a kitchen tablet or family phones on the same Wi-Fi.

### Optional Environment Variables
- `PORT` — HTTP port (default: `3000`)
- `HOST` — Bind address (default: `0.0.0.0` for LAN access; set `127.0.0.1` for local-only)
- `HEARTHBOARD_DATA_DIR` — Directory for `hearthboard.db` (default: `./data`)

## Data Backup
All household settings, family members, chores, completion history, and calendar events live in `data/hearthboard.db`. Back up that single file to preserve your family board.
