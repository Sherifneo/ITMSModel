# SBAHC PMTS — Project, Task and Shift Management

A web app for managing projects, tasks, IT service tickets, nursing shift rotas and workforce records for a healthcare organisation. The React frontend and Node/Express backend run on MySQL/MariaDB.

**All people, emails, phone numbers and project data in this repository are dummy examples.** Nothing here is real.

## Features
- Projects, phases and governance
- Task management with calendar view
- Service tickets with SLA and escalation
- Shift rotas and coverage patterns
- Workforce and user profiles

## Project layout
- `frontend/` — React + Vite app
- `backend/` — Express API, SQL migrations (`backend/migrations/`) and seed scripts
- `*.md` — feature map, business notes and deployment guides

## Setup (local)
1. Copy `backend/.env.example` to `backend/.env` and fill in your own database details. Never commit `.env`.
2. Create a MySQL/MariaDB database and run the migrations in `backend/migrations/` in order.
3. Optional demo data: run the seed scripts in `backend/`.
4. Start the backend and the frontend (see `LOCAL_DEPLOYMENT_GUIDE.md`).

## Licence
MIT — see [LICENSE](LICENSE).
