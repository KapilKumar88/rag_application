# Master Project Reference

> **This is the single source of truth for the project.**
> Read this before starting any task. Update it after any significant decision, architectural change, or time-consuming bug.
> For side-specific details, see `CLIENT.MD` (frontend) and `SERVER.MD` (backend).

---

## 1. Project Overview

**Name:** RAG Assistant
**Type:** Retrieval-Augmented Generation (RAG) application
**Purpose:** Users upload documents and ask questions about them via an AI-powered chat interface. The backend retrieves relevant document chunks and generates grounded answers using an LLM.

**Monorepo structure:**

- `client/` — React frontend (Vite + React Router DOM + TypeScript)
- `server/` — NestJS backend (TypeScript)
- `project-context/` — Architecture guides and project reference

---

## 2. Quick Links

| Resource                                       | Path                                                     |
| ---------------------------------------------- | -------------------------------------------------------- |
| Full tech stack                                | `project-context/TECH-STACK.md`                          |
| Client details (routes, status, env, pitfalls) | `project-context/CLIENT.MD`                              |
| Server details (routes, status, env, pitfalls) | `project-context/SERVER.MD`                              |
| Client architecture guide                      | `project-context/architecture/CLIENT_STRUCTURE_GUIDE.md` |
| Server architecture guide                      | `project-context/architecture/SERVER_STRUCTURE_GUIDE.md` |

---

## 3. High-Level Architecture

```
Browser (React + React Router DOM)
    │
    │  HTTPS / SSE / WebSocket
    ▼
NestJS API  (/api/v1/*)
    ├── PostgreSQL  (primary data store, via Drizzle ORM)
    ├── Redis       (caching, pub-sub, BullMQ backing store)
    ├── BullMQ      (async document ingestion queue)
    ├── SSE         (authenticated one-way LLM token streaming)
    ├── Socket.io   (planned for realtime notifications / collaboration)
    └── LangChain   (document chunking, embedding, RAG retrieval)
```

---

## 4. Key Architecture Decisions

> Record **why** a decision was made, not just what it is. This prevents revisiting settled debates.

| Decision                                                | Rationale                                                                                                                                                                   |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| React Router DOM for client routing                     | The client uses a standard Vite React entry with React Router DOM. TanStack Router and TanStack Start were removed to avoid maintaining two routing systems.                |
| Client route screen organization                        | Route-level auth screens now live in `client/src/pages` (`login.tsx`, `register.tsx`), while shared layout shells live in `client/src/layout` such as `auth-layout.tsx`.    |
| Drizzle ORM over Prisma                                 | Lighter weight, SQL-close syntax, no code generation step                                                                                                                   |
| Zod for API validation                                  | Single schema is the source of both runtime validation and TypeScript types                                                                                                 |
| BullMQ for document processing                          | Ingestion (chunking + embedding) is slow and async — must not block HTTP responses                                                                                          |
| Repository layer in NestJS                              | Keeps services free of raw DB queries; simplifies unit testing                                                                                                              |
| Versioned API (`/api/v1/`)                              | Allows non-breaking changes when introducing breaking API updates later                                                                                                     |
| Initial auth uses database-backed opaque session tokens | Keeps register/login working with current dependencies while storing only hashed session tokens; JWT guards can be added later if the project standardizes on signed tokens |
| Global backend auth guard validates opaque sessions     | API routes are protected by default through a database-backed bearer session guard; only endpoints marked with `@Public()` bypass authentication                         |
| Logout invalidates only the active session              | `POST /api/v1/auth/logout` deletes the current bearer token's hashed session row, keeping other device sessions intact while the client clears local auth/query state       |
| Reusable Swagger response schema helpers                | Keeps standard `success/message/data` envelopes consistent across endpoints and avoids duplicating common 400/422/500 response docs                                         |
| Client auth API calls use TanStack Query mutations      | Login/register are server-state mutations, so pages use hooks backed by service-layer API calls rather than calling `fetch` directly                                         |
| Client forms use React Hook Form + Zod                  | Keeps form state efficient while sharing validation rules as typed schemas before TanStack Query mutations run                                                               |
| Client env is validated with Zod before dev/build and at startup | Mirrors backend env validation, fails CI/build before Vite runs, and keeps a runtime guard when the app bundle starts                                                |
| Client app routes use auth/guest route guards           | `/app/*` renders only when a non-expired local session exists; guest routes redirect authenticated users back to the app, while the API client still relies on backend 401s |
| Initial LLM chat streams over authenticated SSE         | `POST /api/v1/chat/stream` uses fetch-readable `text/event-stream` with bearer auth; this is the simplest long-term fit for one-way model tokens and does not block adding Socket.io later for other realtime workflows |
| LLM providers live under shared backend services        | Provider implementations, provider tokens, and LangChain adapters are infrastructure concerns reused by API domains, so they live in `server/src/services/llm`; chat-specific orchestration remains in the chat API module |
| Document vectors are isolated by `userId` payload filters | All users share one Qdrant collection, but every point payload includes `userId` and `documentId`; retrieval and cleanup must always include the authenticated `userId` filter so one user's documents merge only with that user's corpus |
| Hybrid document ingestion fallback                     | Uploads use BullMQ when `REDIS_URL` is configured; local/dev setups without Redis process the same ingestion flow inline after durable document metadata and file storage are created |
| Chat is persisted and document-bound only              | General chat is intentionally disabled. Users must create a conversation with one or more indexed documents; messages and document attachments are stored in Postgres, while each streamed answer retrieves chunks only from that conversation's selected documents |
| Chat thinking display is server-controlled             | The backend may emit non-sensitive chat progress events over SSE when `CHAT_SHOW_THINKING=true`; the client renders only events the server sends and cannot enable thinking locally |
| Chat token usage is stored on messages                 | Ollama usage metadata from the final stream chunk is persisted with chat messages: prompt/input tokens on the user message and completion/total tokens on the assistant message |

---

## 5. Known Pitfalls & Lessons Learned

> **Update this section whenever something costs significant debugging time.**
> This is the most valuable section in this file — it prevents repeating the same mistakes.

### Zod string email validator deprecation

- **Area:** server
- **What happened:** `z.string().email()` raised a TypeScript deprecation warning from Zod.
- **Root cause:** Current Zod versions deprecate chained string format helpers like `.email()` in favor of top-level format schemas.
- **Fix / Prevention:** Use `z.email()` for email validation, then chain constraints such as `.max(320).toLowerCase()` as needed.

### CORS origins must match the actual dev URL

- **Area:** both
- **What happened:** `ALLOWED_ORIGINS` appeared not to take effect even though it was present in `server/.env`.
- **Root cause:** CORS compares exact browser origins. Vite can move from port `8080` to `8081`, `8082`, etc. when a port is busy, so an origin not listed in `ALLOWED_ORIGINS` is still rejected.
- **Fix / Prevention:** Keep `ALLOWED_ORIGINS` synchronized with the actual Vite URL, or configure Vite to use a fixed allowed port and restart the Nest server after env changes.

### Nested ternaries reduce UI component readability

- **Area:** client
- **What happened:** `DocumentFileIcon` used nested ternary expressions to choose icon and color classes, making the component harder to scan and violating project coding rules.
- **Root cause:** Compact conditional rendering was used where named helper functions made intent clearer.
- **Fix / Prevention:** Do not use nested ternary operators. Use early returns, `if/else`, lookup maps, or focused helper functions for multi-branch UI decisions.

**Entry format:**

### [Short title of the problem]

- **Area:** client | server | infra | both
- **What happened:** Brief description of the bug or time sink
- **Root cause:** What actually caused it
- **Fix / Prevention:** What to do differently next time

---

## 6. Development Setup

```bash
# Backend
cd server && npm install && npm run start:dev

# Database migrations
cd server && npm run db:generate && npm run db:migrate

# Frontend
cd client && bun install && bun run dev
```

- Backend runs on `http://localhost:3000`
- Frontend runs on `http://localhost:5173`
- API prefix: `/api/v1/`
- Qdrant defaults to `http://127.0.0.1:6333`
- Document uploads default to `5 MB` on both client and server and are stored under `server/uploads`

---

## 7. Coding Rules (Quick Reference)

> Full rules are in `AGENTS.md`. This is a condensed cheat sheet for AI agents and developers.

| Rule                       | Detail                                                        |
| -------------------------- | ------------------------------------------------------------- |
| No `any` type              | Always define `interface`, `type`, or `enum`                  |
| No direct env access       | Use typed config modules (`src/config/`) on both sides        |
| No API calls in components | Use service files (`src/services/`)                           |
| No DB queries in services  | Use repository files (`<domain>.repository.ts`)               |
| Transactions required      | Any multi-step DB write must use `db.transaction()`           |
| Validate all inputs        | Zod schema on every API endpoint                              |
| Document all endpoints     | Swagger with every possible status code                       |
| Server state               | TanStack Query only                                           |
| Client UI state            | Zustand only                                                  |
| Code splitting             | `React.lazy` + `Suspense` for routes and heavy components     |
| Optional chaining          | Use `?.` when accessing potentially null/undefined properties |
| No nested ternaries        | Use early returns, `if/else`, lookup maps, or helper functions |
| No chained JSX ternaries   | Extract conditional rendering into independent statements or focused helper components |
| Cognitive complexity limit | Keep every function at or below cognitive complexity 15; split helpers/components before exceeding it |
| Small focused files        | One responsibility per file; no large monolithic files        |
