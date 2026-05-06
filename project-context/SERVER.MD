# Server Reference

> Detailed backend state for this project. Keep this up to date as the backend evolves.
> For high-level architecture decisions, see `MASTER_PROJECT_REFERENCE.MD`.
> For folder and file conventions, see `project-context/architecture/SERVER_STRUCTURE_GUIDE.md`.

---

## 1. Tech Stack

| Concern | Library |
|---|---|
| Framework | NestJS |
| Language | TypeScript |
| Database | PostgreSQL |
| ORM | Drizzle ORM |
| Validation | Zod |
| Auth | Database-backed opaque session tokens initially; JWT guard planned |
| Cache / Pub-Sub | Redis |
| Queues | BullMQ |
| Real-time | Socket.io |
| AI / LLM | LangChain |

---

## 2. Environment Variables

File: `server/.env`

| Variable | Purpose |
|---|---|
| `PORT` | Server port (default: `3000`) |
| `DATABASE_URL` | PostgreSQL connection string |
| `REDIS_URL` | Redis connection string |
| `SWAGGER_ENABLED` | Enables Swagger docs at `/api/docs` (default: `true`) |
| `LLM_PROVIDER` | LLM provider selector (default: `ollama`) |
| `OLLAMA_BASE_URL` | Ollama server URL (default: `http://127.0.0.1:11434`) |
| `OLLAMA_CHAT_MODEL` | Default Ollama chat model (default: `llama3.1:8b`) |
| `OLLAMA_EMBEDDING_MODEL` | Default Ollama embedding model (default: `mxbai-embed-large`) |
| `OLLAMA_REQUEST_TIMEOUT_MS` | Ollama request timeout in milliseconds (default: `120000`) |
| `CHAT_SHOW_THINKING` | Emits server-controlled chat progress/thinking SSE events when `true` (default: `false`) |
| `CHAT_SYSTEM_PROMPT` | Default stateless chat system prompt used by the LLM provider |
| `DOCUMENT_MAX_UPLOAD_MB` | Backend upload limit in MB (default: `5`) |
| `DOCUMENT_UPLOAD_DIR` | Original document storage directory (default: `uploads`) |
| `DOCUMENT_ALLOWED_EXTENSIONS` | CSV list of accepted extensions (default: `.pdf,.docx,.txt,.csv,.md`) |
| `DOCUMENT_CHUNK_SIZE` | LangChain chunk size (default: `1000`) |
| `DOCUMENT_CHUNK_OVERLAP` | LangChain chunk overlap (default: `200`) |
| `QDRANT_URL` | Qdrant REST URL (default: `http://127.0.0.1:6333`) |
| `QDRANT_API_KEY` | Optional Qdrant API key |
| `QDRANT_COLLECTION` | Shared vector collection name (default: `rag_document_chunks`) |

> **Rule:** Never access `process.env` directly in application code. Always go through Nest's typed `ConfigService`.
> Startup env validation is handled by `ConfigModule.forRoot({ validate })` using Zod in `src/config/validate-env/index.ts`.

---

## 3. API Endpoints

Base prefix: `/api/v1/`

> Add rows as endpoints are built. Include auth requirement and status.

### Auth (`/api/v1/auth`)

| Method | Path | Auth | Status | Description |
|---|---|---|---|---|
| POST | `/api/v1/auth/register` | Public | ✅ Done | Register a new user and receive an access token |
| POST | `/api/v1/auth/login` | Public | ✅ Done | Login and receive an access token |
| POST | `/api/v1/auth/forgot-password` | Public | ⬜ Pending | Request password reset email |
| POST | `/api/v1/auth/reset-password` | Public | ⬜ Pending | Reset password via token |
| GET | `/api/v1/auth/me` | JWT | ⬜ Pending | Get current authenticated user |

### Documents (`/api/v1/documents`)

| Method | Path | Auth | Status | Description |
|---|---|---|---|---|
| POST | `/api/v1/documents` | Session bearer token | ✅ Done | Upload a document and start indexing |
| GET | `/api/v1/documents` | Session bearer token | ✅ Done | List user's documents |
| GET | `/api/v1/documents/:id` | Session bearer token | ✅ Done | Get one current-user document |
| POST | `/api/v1/documents/:id/reindex` | Session bearer token | ✅ Done | Re-index one current-user document |
| DELETE | `/api/v1/documents/:id` | Session bearer token | ✅ Done | Delete a document, chunks, vectors, and stored original |

### Chat (`/api/v1/chat`)

| Method | Path | Auth | Status | Description |
|---|---|---|---|---|
| POST | `/api/v1/chat/conversations` | JWT | ⬜ Pending | Create a new conversation |
| GET | `/api/v1/chat/conversations` | JWT | ⬜ Pending | List conversations |
| POST | `/api/v1/chat/conversations/:id/messages` | JWT | ⬜ Pending | Send a message (triggers RAG) |
| GET | `/api/v1/chat/conversations/:id/messages` | JWT | ⬜ Pending | Get messages for a conversation |
| POST | `/api/v1/chat/stream` | Session bearer token | ✅ Done | Stateless LangChain/Ollama response streaming over authenticated SSE |

### Usage (`/api/v1/usage`)

| Method | Path | Auth | Status | Description |
|---|---|---|---|---|
| GET | `/api/v1/usage` | JWT | ⬜ Pending | Get usage stats for current user |

---

## 4. Database Schema

> Add tables as they are created. Record the schema file path.

| Table | Schema File | Status |
|---|---|---|
| Schema aggregate | `src/database/schemas/index.ts` | ✅ Done |
| `users` | `src/database/schemas/users.schema.ts` | ✅ Done |
| `user_sessions` | `src/database/schemas/user-sessions.schema.ts` | ✅ Done |
| `documents` | `src/database/schemas/documents.schema.ts` | ✅ Done |
| `document_chunks` | `src/database/schemas/document-chunks.schema.ts` | ✅ Done |
| `chat_conversations` | `src/database/schemas/chat-conversations.schema.ts` | ✅ Done |
| `chat_conversation_documents` | `src/database/schemas/chat-conversation-documents.schema.ts` | ✅ Done |
| `chat_messages` | `src/database/schemas/chat-messages.schema.ts` | ✅ Done |

---

## 5. Build Status

| Feature | Status | Notes |
|---|---|---|
| Project scaffold | ✅ Done | NestJS default setup |
| Config module (`src/config/`) | ✅ Done | Nest `ConfigModule` + Zod startup validation for `PORT` and `DATABASE_URL` |
| Database connection (Drizzle) | ✅ Done | PostgreSQL via `drizzle-orm/node-postgres` |
| Database service | ✅ Done | `src/services/database/` exposes typed Drizzle instance and closes pg pool on shutdown |
| LLM provider service | ✅ Done | `src/services/llm/` exposes a provider-neutral chat streaming token and Ollama LangChain adapter |
| Auth module (register / login) | ✅ Done | Uses scrypt password hashes and hashed opaque session tokens |
| JWT guard + `@Public()` decorator | ⬜ Pending | |
| Document upload endpoint | ✅ Done | Multipart upload, 5 MB default, originals retained in `uploads/` |
| Document ingestion queue (BullMQ) | ✅ Done | Uses BullMQ when `REDIS_URL` exists; otherwise inline fallback |
| Vector embedding & retrieval | 🟨 Partial | Upload-time chunking, Ollama embeddings, and Qdrant upsert are done; RAG retrieval is not wired to chat yet |
| Stateless LLM chat endpoint | ✅ Done | LangChain `ChatOllama` streaming via `POST /api/v1/chat/stream` |
| RAG chat endpoint | ⬜ Pending | Retrieval, citations, and message persistence are not implemented yet |
| Real-time streaming (SSE) | ✅ Done | Authenticated fetch-readable SSE for one-way LLM response tokens |
| Real-time streaming (Socket.io) | ⬜ Pending | Reserved for notifications / collaboration workflows |
| Usage tracking | ⬜ Pending | |
| Global exception filter | ⬜ Pending | Standardized error response shape |
| Swagger setup | ✅ Done | Docs mounted at `/api/docs` when enabled |
| Health check endpoint | ⬜ Pending | DB + Redis ping |

---

## 6. Key Decisions (Backend)

| Decision | Rationale |
|---|---|
| Repository layer | Keeps services free of raw DB queries; makes unit testing services easier |
| Drizzle ORM | Lightweight, SQL-close, no build step or Prisma client generation |
| BullMQ for ingestion | Document processing (chunk, embed, store vectors) is slow — must be async |
| Versioned API (`/api/v1/`) | Allows introducing breaking changes in `v2` without disrupting existing clients |
| Global DatabaseModule | Makes the Drizzle connection available to repositories without repeating pool setup |
| Opaque auth sessions before JWT guards | Register/login can ship with hashed database-backed tokens now; authorization guards can later validate sessions or be swapped to JWT once `@nestjs/jwt` is introduced |
| SSE over fetch for initial chat tokens | The chat stream is a one-way response from server to browser and must include bearer auth headers, so `POST` + fetch `ReadableStream` is simpler than Socket.io or native `EventSource` for the first production path |
| LLM provider layer under `src/services/llm` | Provider tokens and LangChain adapters are infrastructure, not chat-controller logic; keeping them in `services/llm` makes future providers reusable across RAG, document processing, and chat domains |
| Qdrant collection shared across users | Every vector payload stores `userId`, `documentId`, `chunkId`, `fileName`, and `chunkIndex`; retrieval and cleanup must always include the authenticated `userId` filter |
| Original uploads retained | Stored files support re-indexing and future preview/download features; `server/uploads` is gitignored |
| Chat token usage persistence | Ollama's final streamed usage metadata is stored for cost/usage reporting: `input_tokens` on user messages, `output_tokens` and `total_tokens` on assistant messages |

---

## 7. Known Pitfalls & Lessons Learned

> Add an entry every time something costs significant debugging time.

_No pitfalls recorded yet._

**Entry format:**

### [Short title]
- **Area:** api | database | queue | auth | infra | config
- **What happened:** Brief description
- **Root cause:** What actually caused it
- **Fix / Prevention:** What to do differently next time
