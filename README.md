# FitZone – Gym Management Platform (v2)

Django + DRF + SimpleJWT backend · React (Vite) + Tailwind frontend.
Role-based interfaces (Admin / Trainer / Member), Admin-controlled permission toggles, full Trainer & Member CRUD,
workout & diet management, class booking, attendance, expiry alerts and a dark-mode option.

## Run it

### Backend (Python 3.10+)
```bash
cd backend
python3 -m venv venv && source venv/bin/activate      # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                                  # optional

python manage.py migrate                              # applies ALL migrations (accounts → memberships → programs …)
python manage.py createsuperuser                      # email, full name, password → this is your ADMIN login
python manage.py seed_demo                            # optional demo data (see below)
python manage.py runserver                            # http://localhost:8000  (API only; "/" is intentionally 404)
```
**Upgrading from v1?** Just run `python manage.py migrate` again. It adds: `MemberProfile.assigned_trainer`,
`MemberProfile.fitness_goal`, the `PermissionSetting` table and the new `programs` app tables. Existing data is kept.

### Frontend (Node 18+)
```bash
cd frontend
cp .env.example .env            # VITE_API_URL=http://localhost:8000/api
npm install
npm run dev                     # http://localhost:5173
```
Run both servers at the same time. Demo logins (after `seed_demo`, password `Gym@12345`):
`trainer@gym.test` (Trainer) · `anu@gym.test`, `john@gym.test`, `sara@gym.test` (Members) · Admin = your superuser.

Tests: `cd backend && python manage.py test` (13 tests).

## How roles work
| | Admin | Trainer | Member |
|---|---|---|---|
| Lands on | `/admin/dashboard` | `/trainer/dashboard` | `/member/dashboard` |
| Modules | Dashboard, Members, Trainers, Plans, Subscriptions, Expiry Alerts, Workout & Diet, Classes, Attendance, **Access Control** | Dashboard, My Members, Workout & Diet*, Classes, Attendance* | Dashboard, My Plan*, Book Classes*, Attendance* |
| Sees finance? | Yes | **No** | No |

\* shown only when the Admin's toggle allows it.

* After login the app reads `/api/auth/me/` → `role`, `modules`, `permissions`, then redirects to the role's home.
* Every `/admin/*`, `/trainer/*`, `/member/*` route is wrapped in `RoleRoute`; wrong role → **Access denied**.
  Module routes additionally use `Gate` (the module must be granted by the backend).
* **Security is enforced in the API too** (DRF permission classes + per-request toggle checks); hiding menus is only UX.

### Access Control toggles (Admin → Access Control)
Saved per toggle, enforced server-side, picked up by signed-in users when they refocus/reload the app.

| Role | Toggle | Effect |
|---|---|---|
| Trainer | Add new members | Shows **+ Add New Member**; API allows onboarding (auto-assigned to that trainer) |
| Trainer | Edit assigned members | Edit button / PATCH allowed |
| Trainer | View member phone numbers | Off → phone & emergency phone returned as `null` ("Hidden") |
| Trainer | Manage workouts / diets | Controls the Workout & Diet module and its APIs |
| Trainer | Create & edit classes / Check members in | Controls class writes / attendance module |
| Member | View workout plan / diet plan | Controls the "My Plan" content |
| Member | View assigned trainer | Shows/hides the trainer card |
| Member | Book classes / Self check-in | Controls those modules and APIs |

## API summary
| Endpoint | Who |
|---|---|
| `POST /api/auth/login/`, `/token/refresh/`, `/logout/` · `GET/PATCH /api/auth/me/` | all |
| `GET/PATCH /api/auth/permissions/` | Admin |
| `/api/trainers/` (CRUD + login credentials) | Admin |
| `/api/members/` (CRUD; assign trainer + plan) | Admin all · Trainer: assigned only, toggle-controlled, no delete |
| `/api/memberships/plans/` · `/subscriptions/` · `/expiring-soon/` | Admin |
| `GET /api/memberships/subscriptions/mine/` | Member |
| `GET/PUT /api/programs/workouts/<member_id>/` · `/diets/<member_id>/` | Admin · Trainer (assigned + toggle) |
| `GET /api/programs/my/` | Member (today's workout + meals) |
| `/api/classes/` (+ `book`, `cancel-booking`, `my-bookings`, `bookings`) | per role |
| `GET /api/attendance/`, `POST /api/attendance/check-in/` | per role |
| `GET /api/dashboard/stats/` | Admin (gym-wide + revenue) · Trainer (own members & schedule only) |

## Frontend structure
```
src/
 api/        axios client (JWT + auto-refresh) + endpoint helpers
 context/    AuthContext (user, role, modules, permissions, can()), ThemeContext (dark mode)
 routes/     ProtectedRoute, RoleRoute, Gate
 layouts/    AppShell: collapsible sidebar (desktop), bottom nav + slide-up sheet (mobile)
 components/ ui kit (Avatar, Badge, ProgressBar, StatCard, Toggle…), Drawer, Modal, Member/Trainer forms
 pages/      Login · Members · Classes · Attendance · admin/* · trainer/* · member/*
```
Toasts (react-hot-toast) fire on every create / update / delete / error.

## Notes for production
Set `DJANGO_DEBUG=False`, a strong `DJANGO_SECRET_KEY`, real hosts/CORS origins, PostgreSQL + gunicorn, HTTPS.
Consider DRF pagination for very large lists and an HttpOnly-cookie refresh token. Email reminders print to the console until SMTP is configured.
