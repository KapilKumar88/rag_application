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
| `VITE_API_BASE_URL` | Versioned backend API base URL (e.g. `http://localhost:3000/api/v1`) |
| `VITE_APP_NAME`     | Application display name                            |
| `VITE_DOCUMENT_MAX_UPLOAD_MB` | Client-side upload limit in MB (default: `5`) |

> **Rule:** Never access `import.meta.env` directly in application code. Always go through `src/config/env.config.ts`.
> Env validation runs before `npm run dev`, `npm run build`, and `npm run build:dev` through `scripts/validate-env.mjs`, then again at browser startup through `src/config/validate-env`.

---

## 3. Routes

| Route              | File                         | Status              | Notes                                    |
| ------------------ | ---------------------------- | ------------------- | ---------------------------------------- |
| `/`                | `src/App.tsx`                | ✅ Done             | Redirects to `/login`                    |
| `/login`           | `pages/login.tsx`            | ✅ Done             | Uses TanStack Query mutation and auth service |
| `/register`        | `pages/register.tsx`         | ✅ Done             | Uses TanStack Query mutation and auth service |
| `/forgot-password` | `routes/forgot-password.tsx` | ✅ Done (UI only)   | Not wired to API                         |
| `/reset-password`  | `routes/reset-password.tsx`  | ✅ Done (UI only)   | Not wired to API                         |
| `/app`             | `routes/app.tsx`             | ✅ Done             | App shell — sidebar + header layout      |
| `/app/chat`        | `routes/app.chat.tsx`        | ✅ Done             | Streams stateless Ollama responses from the backend |
| `/app/documents`   | `routes/app.documents.tsx`   | ✅ Done             | Lists, uploads, deletes, and re-indexes documents through `/api/v1/documents` |
| `/app/usage`       | `routes/app.usage.tsx`       | ✅ Done (mock data) | Not wired to API                         |
| `/app/settings`    | `routes/app.settings.tsx`    | ✅ Done (mock data) | Not wired to API                         |

---

## 4. Build Status

| Feature                             | Status     | Notes                                  |
| ----------------------------------- | ---------- | -------------------------------------- |
| Project scaffold                    | ✅ Done    | Vite + React Router DOM + shadcn/ui    |
| Auth pages (UI)                     | ✅ Done    | Login, register, forgot/reset password |
| App shell layout                    | ✅ Done    | Sidebar + header                       |
| Chat UI                             | ✅ Done    | Streams stateless LLM responses over authenticated SSE |
| Documents page                      | ✅ Done    | Mock data only                         |
| Usage page                          | ✅ Done    | Mock data only                         |
| Settings page                       | ✅ Done    | Mock data only                         |
| Auth guard / route protection       | ⬜ Pending |                                        |
| Config module (`src/config/`)       | ✅ Done    | Typed env and API config wrappers      |
| API client setup (`src/lib/`)       | ✅ Done    | Fetch-based typed API client           |
| Auth service + TanStack Query hooks | ✅ Done    | Login/register mutations wired         |
| Auth form validation                | ✅ Done    | React Hook Form + Zod schemas          |
| Chat — wire to real API             | ✅ Done    | Uses `POST /api/v1/chat/stream` with fetch-readable SSE; no persistence or RAG yet |
| Documents — wire to real API        | ✅ Done    | Upload + list + delete + re-index      |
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
| Fetch API client before Axios       | Keeps auth integration dependency-light while preserving a central service layer; add Axios later only if interceptors or richer request middleware are needed |
| Auth session persistence service    | Login/register persist returned auth data in localStorage through `auth-session.service.ts`; route guards and a Zustand auth store can build on this later |
| React Hook Form + Zod for auth forms | Keeps login/register form state local and validates inputs before API mutations are sent |
| Zod validated client env config     | `env.config.ts` parses `import.meta.env` through `config/validate-env` so application code uses typed config only |
| Fetch-readable SSE for chat streaming | Native `EventSource` cannot send bearer auth headers, and `apiClient.request()` is JSON-oriented, so chat streaming uses raw `fetch` while reusing shared API URL/auth/error helpers and a dedicated SSE parser |
| Multipart document uploads use a feature service | The shared API client remains JSON-oriented; document upload uses `fetch` with `FormData` while reusing shared URL and bearer-auth helpers |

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
