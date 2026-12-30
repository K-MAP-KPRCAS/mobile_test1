# TransitPulse — Workshop Machine Maintenance Tracker

Mobile application for small workshops to manage machines, track service history, schedule maintenance, report breakdowns, and receive service reminders.

## Technology Stack

- **Frontend:** React Native + Expo + TypeScript (`Source-Code/mobile/`)
- **Backend:** Python + FastAPI (`Source-Code/backend/`)
- **Database & Auth:** Supabase PostgreSQL + Supabase Auth (`Source-Code/database/`)
- **Offline Storage:** SQLite (`expo-sqlite`)
- **Notifications:** Expo Notifications
- **Build:** Expo EAS

## User Roles

- **Admin** — Manage machines, users, schedules, and reports.
- **Technician** — Update service records and maintenance status.
- **Staff** — View machines and report breakdowns.

## Repository Structure

```text
Common-Template/
├── Source-Code/
│   ├── mobile/          # React Native + Expo + TypeScript app
│   ├── backend/         # Python + FastAPI REST API
│   └── database/        # Supabase PostgreSQL migrations & seed data
├── apk/                 # Android release build outputs
├── assets/screenshots/  # Documentation screenshots
└── setup/               # Template setup & commit workflow helpers
```

## Quick Start

### 1. Database (Supabase)
Run `Source-Code/database/migrations/001_initial_schema.sql` in your Supabase SQL Editor, followed by `Source-Code/database/seed.sql` for sample data.

### 2. Backend (FastAPI)
```bash
cd Source-Code/backend
cp .env.example .env   # Fill in Supabase URL & keys
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```
API docs: `http://localhost:8000/docs`

### 3. Mobile (Expo)
```bash
cd Source-Code/mobile
cp .env.example .env   # Fill in API URL & Supabase anon key
npm install
npx expo start
```
