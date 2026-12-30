# TransitPulse

TransitPulse is a workshop machine-maintenance application built with Expo/React Native, FastAPI, and Supabase.

## Features

- Supabase email/password authentication
- Admin, technician, and staff role permissions
- Machine inventory and machine-detail history
- Maintenance scheduling and technician assignment
- Service-history records with parts, expenses, remarks, and status
- Breakdown reports with priority, resolution status, and images
- Push and in-app reminders
- Offline SQLite cache and pending-change synchronization
- Reports for machine performance, expenses, breakdown frequency, and maintenance

## Architecture

```text
Mobile (Expo + React Native)
  -> Supabase Auth and PostgreSQL
  -> FastAPI REST API
  -> Supabase PostgreSQL / Storage
```

The mobile app uses Supabase directly for authenticated data operations and the FastAPI API for REST services, JWT role enforcement, and structured error handling.

## Repository layout

```text
Source-Code/mobile/       Expo mobile application
Source-Code/backend/      FastAPI application
Source-Code/database/     PostgreSQL migrations and seed data
apk/                      Release APK/AAB artifacts
assets/screenshots/       Application screenshots
setup/                    Setup and build helpers
```

## Prerequisites

- Node.js 20 or later
- Python 3.11 or later
- Expo CLI/EAS CLI
- A Supabase project
- Android Studio or a connected Android device

## Supabase setup

1. Create a Supabase project.
2. In the SQL editor, run every migration in `Source-Code/database/migrations/` in numeric order.
3. Optionally run `Source-Code/database/seed.sql`.
4. Create or verify the `breakdown-images` public storage bucket if migration 006 was not applied.
5. Add an auth trigger/profile record as defined in migration 001.

Production RLS depends on authenticated users being members of a workshop. Keep the service role key server-only.

## Backend setup

```powershell
cd Source-Code/backend
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

Configure:

```text
APP_NAME=TransitPulse API
ENVIRONMENT=production
API_V1_PREFIX=/api/v1
CORS_ORIGINS=https://your-mobile-or-web-origin
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=public-anon-key
SUPABASE_SERVICE_ROLE_KEY=server-only-service-role-key
SUPABASE_JWT_SECRET=Supabase-JWT-secret
```

API documentation is available at `/docs` and OpenAPI at `/openapi.json`.

## Mobile setup

```powershell
cd Source-Code/mobile
npm install
Copy-Item .env.example .env
npx expo start
```

Configure:

```text
EXPO_PUBLIC_API_URL=https://api.example.com/api/v1
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=public-anon-key
```

Never use the Supabase service role key in the mobile app.

## Android release build

Authenticate and link the project:

```powershell
cd Source-Code/mobile
npx eas-cli login
npx eas-cli build:configure
npx eas-cli whoami
```

Preview APK:

```powershell
npx eas-cli build --platform android --profile preview
```

Production AAB:

```powershell
npx eas-cli build --platform android --profile production
```

Download artifacts from Expo and copy delivered files into `apk/`.

## API overview

| Area | Endpoints |
|---|---|
| Health | `GET /api/v1/health` |
| Account | `GET /api/v1/me` |
| Machines | `GET/POST/PATCH/DELETE /api/v1/machines` |
| Maintenance | `GET/POST/PATCH /api/v1/maintenance/schedules` |
| Service records | `GET/POST /api/v1/maintenance/services` |
| Breakdowns | `GET/POST/PATCH /api/v1/breakdowns` |
| Service types | `GET/POST /api/v1/service-types` |
| Notifications | `GET/PATCH/POST /api/v1/notifications` |

Protected routes require `Authorization: Bearer <Supabase access token>`.

## Testing

Mobile:

```powershell
cd Source-Code/mobile
npm run typecheck
```

Backend:

```powershell
cd Source-Code/backend
python -m pytest -q
```

## Final testing report

| Area | Result |
|---|---|
| Mobile TypeScript | Passed |
| Backend pytest suite | Passed |
| OpenAPI generation | Passed |
| Health endpoint | Passed |
| Protected route auth guard | Passed |
| Supabase environment smoke check | Requires deployment credentials |
| Expo dependency validation | Passed — 18/18 |
| Android preview APK build | Passed — build 90ab0ae3 |
| Android production AAB build | Passed — build a4201482 |
| Production runtime credentials | Requires real API/Supabase values |

## Release checklist

- [ ] Supabase migrations run in numeric order
- [ ] Supabase seed data and auth trigger verified
- [ ] Storage bucket and storage policies verified
- [ ] Production API URL configured
- [ ] Supabase public URL and anon key configured
- [ ] Backend CORS origins restricted
- [ ] Service-role and JWT secrets stored only in backend/EAS secrets
- [ ] Notification permissions tested on Android
- [ ] Offline create/update and reconnection sync tested
- [ ] Conflict handling reviewed
- [ ] Admin, technician, and staff flows tested
- [ ] APK preview installed on a physical device
- [ ] Production AAB signed and uploaded for review
- [ ] EAS build project ID and credentials configured
