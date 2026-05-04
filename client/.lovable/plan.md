## RAG Assistant — Frontend UI Plan

A modern, responsive SaaS UI for a Retrieval-Augmented Generation app. Indigo accent, system theme (light/dark with toggle), mock data only — no backend.

### Design system

- **Accent**: Indigo (primary actions, active states, focus rings)
- **Surfaces**: White/near-white in light, deep slate in dark; soft shadows, subtle borders, rounded-xl cards
- **Typography**: Inter-style sans, generous whitespace
- **Theme**: Respects system preference on first load, with a toggle in the header and Settings; persisted to localStorage
- **Icons**: lucide-react throughout
- **Components**: shadcn/ui (Button, Card, Input, Textarea, Dialog, DropdownMenu, Avatar, Badge, Table, Tabs, Progress, Sidebar, Sheet, Sonner toasts, Switch, Select, Slider)

### Routes (TanStack Router file-based)

Auth (centered card layout, gradient/abstract background, "RAG Assistant" wordmark):
- `/login` — email + password, links to register & forgot
- `/register` — name, email, password, confirm
- `/forgot-password` — email + "send reset link"
- `/reset-password` — new password + confirm

App (sidebar + header layout, protected feel via mock — no real guard):
- `/app/chat` — chat interface (default landing after "login")
- `/app/documents` — upload & manage
- `/app/usage` — stats dashboard
- `/app/settings` — profile, password, model, theme

A single `_app` style layout route (`src/routes/app.tsx`) provides Sidebar + Header + `<Outlet/>`. Auth routes use their own minimal layout.

### Screen details

**Auth screens**
Centered card (max-w-md), logo lockup at top, primary indigo CTA, secondary text links between flows, soft gradient backdrop with subtle grid/blur. Mobile: full-width with comfortable padding.

**Main app shell**
- Sidebar (shadcn `Sidebar`, collapsible to icon strip on desktop, drawer on mobile via `Sheet`):
  - Brand: "RAG Assistant" + spark icon
  - Nav: Chat, Documents, Usage Stats, Settings (active state highlighted)
  - Bottom: user profile card (avatar, name, email, dropdown for sign out)
- Header (sticky, h-14, border-b):
  - Page title (driven by route)
  - Search input (command-palette feel, ⌘K hint)
  - "Upload document" primary button (opens upload dialog from anywhere)
  - Theme toggle, user avatar dropdown

**Chat (`/app/chat`)**
- Conversation list rail (collapsible, shows mock chats with titles + timestamps, "New chat" button at top)
- Main panel: scrollable message stream
  - User bubbles right-aligned (indigo tint), AI left-aligned (muted surface)
  - AI messages render basic markdown (headings, bold, lists, inline code, code blocks) via `react-markdown` + `remark-gfm`
  - Sources block beneath AI replies: small chips like `employee-policy.pdf · p.12`, `onboarding-guide.pdf`
  - Copy / regenerate buttons on hover
  - Typing/thinking shimmer state
- Empty state: centered illustration + "Upload documents and start asking questions." + 4 suggested prompt chips
- Composer pinned to bottom: auto-growing `Textarea`, send button, model selector pill, suggested-question chips above input on empty/short threads
- Subtle footer line: "Tokens used: 2,430 · gpt-4o-mini"

**Documents (`/app/documents`)**
- Drag-and-drop zone (dashed indigo border on hover, accepts PDF/DOCX/TXT/CSV/MD)
- Upload progress list (per-file `Progress` bar, status pill)
- Toolbar: search, type filter, status filter, view toggle (grid / table)
- Document table (default) and grid card view:
  - Icon by type, name, size, uploaded date, status badge (Processing=amber, Indexed=emerald, Failed=red), chunks/tokens, row actions menu (View, Re-index, Delete with confirm dialog)
- Empty state: upload icon + CTA
- ~8 mock documents pre-populated

**Usage Stats (`/app/usage`)**
- 4 stat cards: Total tokens, Tokens today, Total chats, Documents (with delta vs last week)
- Area chart: tokens used over last 14 days (recharts)
- Bar chart: tokens per recent chat (top 8)
- Recent chats table: title, date, tokens, # referenced docs, link to chat

**Settings (`/app/settings`)**
- Tabs: Profile · Security · Model · Appearance
  - Profile: avatar upload (mock), name, email, company, save button
  - Security: current/new/confirm password, "update password"
  - Model: default model `Select`, max response length `Slider`, retrieval top-k `Slider`, temperature `Slider`, "Save preferences"
  - Appearance: theme radio (Light / Dark / System), density toggle

### Reusable components (`src/components/`)

- `app/AppSidebar.tsx`, `app/AppHeader.tsx`, `app/UploadDialog.tsx`, `app/ThemeToggle.tsx`, `app/PageTitle.tsx`
- `auth/AuthLayout.tsx`, `auth/AuthCard.tsx`
- `chat/ChatList.tsx`, `chat/MessageBubble.tsx`, `chat/SourcesList.tsx`, `chat/Composer.tsx`, `chat/EmptyState.tsx`, `chat/Markdown.tsx`
- `documents/Dropzone.tsx`, `documents/DocumentTable.tsx`, `documents/DocumentGrid.tsx`, `documents/StatusBadge.tsx`
- `usage/StatCard.tsx`, `usage/UsageChart.tsx`
- Mock data in `src/lib/mock/` (chats, messages, documents, usage)

### Technical notes

- Theme: `next-themes`-style local provider writing `class="dark"` on `<html>`, defaulting to system, toggle persists to localStorage. Add CSS vars are already in `styles.css` — switch primary/ring/accent to indigo oklch values for both modes.
- Routing: `src/routes/app.tsx` as layout with `<Outlet/>`; child routes `app.chat.tsx`, `app.documents.tsx`, `app.usage.tsx`, `app.settings.tsx`. Auth routes flat at root. Index route (`/`) redirects to `/app/chat` for demo convenience.
- Each route sets its own `head()` meta (title + description).
- Charts: `recharts` (already common in shadcn ecosystem).
- Markdown: `react-markdown` + `remark-gfm`.
- All "actions" (login, send message, upload, save) show a Sonner toast and update local state — no network calls.
- Fully responsive: sidebar becomes a Sheet drawer below `md`; chat composer/header stack gracefully; tables collapse to cards on small screens.

### Out of scope

- No real authentication, file storage, AI calls, or persistence beyond localStorage for theme.
- No backend, database, or server functions.