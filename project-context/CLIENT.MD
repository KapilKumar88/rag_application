# Client Reference

> Detailed frontend state for this project. Keep this up to date as the frontend evolves.
> For high-level architecture decisions, see `MASTER_PROJECT_REFERENCE.MD`.
> For folder and file conventions, see `project-context/architecture/CLIENT_STRUCTURE_GUIDE.md`.

---

## 1. Tech Stack

| Concern           | Library          |
| ----------------- | ---------------- |
| Bundler           | Vite             |
| Framework         | React (latest)   |
| Language          | TypeScript       |
| Router            | React Router DOM |
| Server state      | TanStack Query   |
| Client UI state   | Zustand          |
| Styling           | Tailwind CSS     |
| Component library | shadcn/ui        |

---

## 2. Environment Variables

File: `client/.env`

| Variable            | Purpose                                             |
| ------------------- | --------------------------------------------------- |
| `VITE_API_BASE_URL` | Backend API base URL (e.g. `http://localhost:3000`) |
| `VITE_APP_NAME`     | Application display name                            |

> **Rule:** Never access `import.meta.env` directly in application code. Always go through `src/config/env.config.ts`.

---

## 3. Routes

| Route              | File                         | Status              | Notes                                    |
| ------------------ | ---------------------------- | ------------------- | ---------------------------------------- |
| `/`                | `src/App.tsx`                | ✅ Done             | Redirects to `/login`                    |
| `/login`           | `pages/login.tsx`            | ✅ Done (UI only)   | React Router DOM route; not wired to API |
| `/register`        | `pages/register.tsx`         | ✅ Done (UI only)   | React Router DOM route; not wired to API |
| `/forgot-password` | `routes/forgot-password.tsx` | ✅ Done (UI only)   | Not wired to API                         |
| `/reset-password`  | `routes/reset-password.tsx`  | ✅ Done (UI only)   | Not wired to API                         |
| `/app`             | `routes/app.tsx`             | ✅ Done             | App shell — sidebar + header layout      |
| `/app/chat`        | `routes/app.chat.tsx`        | ✅ Done (mock data) | Not wired to API                         |
| `/app/documents`   | `routes/app.documents.tsx`   | ✅ Done (mock data) | Not wired to API                         |
| `/app/usage`       | `routes/app.usage.tsx`       | ✅ Done (mock data) | Not wired to API                         |
| `/app/settings`    | `routes/app.settings.tsx`    | ✅ Done (mock data) | Not wired to API                         |

---

## 4. Build Status

| Feature                             | Status     | Notes                                  |
| ----------------------------------- | ---------- | -------------------------------------- |
| Project scaffold                    | ✅ Done    | Vite + React Router DOM + shadcn/ui    |
| Auth pages (UI)                     | ✅ Done    | Login, register, forgot/reset password |
| App shell layout                    | ✅ Done    | Sidebar + header                       |
| Chat UI                             | ✅ Done    | Mock data only                         |
| Documents page                      | ✅ Done    | Mock data only                         |
| Usage page                          | ✅ Done    | Mock data only                         |
| Settings page                       | ✅ Done    | Mock data only                         |
| Auth guard / route protection       | ⬜ Pending |                                        |
| Config module (`src/config/`)       | ⬜ Pending | Typed env wrapper needed               |
| API client setup (`src/lib/`)       | ⬜ Pending | Axios instance with interceptors       |
| Auth service + TanStack Query hooks | ⬜ Pending |                                        |
| Chat — wire to real API             | ⬜ Pending | Including streaming via Socket.io      |
| Documents — wire to real API        | ⬜ Pending | Upload + list + delete                 |
| Usage — wire to real API            | ⬜ Pending |                                        |
| Zustand auth store                  | ⬜ Pending | Store JWT, user profile                |
| Error boundary setup                | ⬜ Pending |                                        |

---

## 5. Key Decisions (Frontend)

| Decision                            | Rationale                                                                                                                 |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| React Router DOM only               | TanStack Router and TanStack Start were removed so the client has a single routing system and a standard Vite entry point |
| Auth pages live in `src/pages`      | Login and register are route-level screens, so React Router imports them from `src/pages`; shared auth shell lives in `src/layout/auth-layout.tsx` |
| Mock data in `src/lib/mock/data.ts` | Unblocks UI development before the API is ready; remove once API is wired                                                 |
| shadcn/ui as component library      | Unstyled primitives with full ownership — no version lock-in                                                              |

---

## 6. Known Pitfalls & Lessons Learned

> Add an entry every time something costs significant debugging time.

_No pitfalls recorded yet._

**Entry format:**

### [Short title]

- **Area:** component | routing | state | styling | build
- **What happened:** Brief description
- **Root cause:** What actually caused it
- **Fix / Prevention:** What to do differently next time
