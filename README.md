# SmartBiz — Frontend

React frontend for SmartBiz, an AI-powered business management SaaS for local Pakistani businesses. Built as a Phase 3 project for the Arbisoft Internship Program 2026.

Backend repo: [smartbiz_backend](https://github.com/khadijaasikander/smartbiz_backend) (see that repo's `API.md` for the full endpoint reference)

---

## Tech Stack

- React 18 + TypeScript + Vite
- React Router v6
- Axios — JWT bearer auth, automatic snake_case ↔ camelCase conversion via interceptor
- Recharts — Expenses category breakdown chart
- CSS Modules — no CSS framework; design tokens live in `src/styles/variables.css`
- lucide-react — icon set used consistently across nav, cards, and buttons

---

## Features

- **Public marketing site** (`/`) — Hero, Features, How It Works, Pricing (figures pulled from the real plan-limits data, not invented). A returning user with a live session skips straight to `/dashboard` instead of seeing marketing copy.
- **Auth** — Register → OTP verify → Login → OTP verify on every login (not just registration), team invites where the invitee sets their own password.
- **Dashboard** — real-time stats (orders today, low stock, top products, recent orders), Financial Summary preview card for owner/admin.
- **Inventory** — product grid with stock-status badges, category management (global + custom, collision-blocked, delete-protected), stock adjustment modal.
- **Vendors** — per-vendor price lists ("Manage Products"), phone entry with a country-code dropdown, a "Create PO" shortcut directly from a price-list row.
- **Purchase Orders** — vendor-filtered product selection with supply-price autofill, draft/send-immediately choice at creation, full item editing on drafts, status-based actions (send/receive/cancel).
- **Orders** — walk-in/online sale entry, discount/tax/delivery breakdown, cancellation with automatic restock.
- **Expenses** — AI-categorized entries (or manual override), an AI Insights banner (real stats + a short Gemini-generated narrative, loaded independently so a slow LLM call never blocks the fast numbers), Week/Month toggle, category/date/AI-categorization filters.
- **Financial Summary** — Revenue, COGS, Gross Profit, Expenses, Net Profit with a Week/Month/All Time toggle. Owner/admin only.
- **AI Assistant** — chat interface over 8 read-only reporting tools plus 5 action tools (create order, create purchase order, add vendor product, adjust stock, add expense). Action tools render as **confirmation cards** — the assistant only ever proposes; a real click executes the action through the same endpoints the rest of the app uses. Chat history persists across page refreshes. Markdown rendering for report-style answers.
- **Users** — invite-only team management, role/designation assignment, pending-invite tracking.
- **Settings** — Business Profile, Your Profile, Security (password change), Notifications, Delete/Deactivate Account (soft-deactivation, reversible).
- **Billing** — usage vs. plan limits. Upgrade buttons currently show "coming soon" (Stripe Checkout not fully wired).

---

## Setup

```bash
git clone https://github.com/khadijaasikander/smartbiz_frontend.git
cd smartbiz_frontend
npm install
```

Create `.env`:

```env
VITE_API_BASE_URL=http://localhost:8000/api
VITE_STRIPE_PUBLISHABLE_KEY=pk_test_...
```

```bash
npm run dev
```

---

## Folder Structure
src/
├── components/
│ ├── layout/ # Sidebar, Header, AppShell (persistent layout route)
│ ├── ui/ # Drawer, Modal, Badge, ConfirmDialog, Skeleton, ToastContext
│ └── auth/ # RequireRole route guard
├── pages/
│ ├── marketing/ # Public landing page
│ ├── auth/ # Register, VerifyOTP, Login, AcceptInvite
│ ├── dashboard/
│ ├── inventory/
│ ├── vendors/
│ ├── purchase-orders/
│ ├── orders/
│ ├── expenses/
│ ├── finance/ # Financial Summary
│ ├── ai-assistant/
│ ├── users/
│ ├── settings/
│ └── billing/
├── context/ # AuthContext, ToastContext
├── services/ # api.ts — axios instance + JWT refresh interceptor
├── config/ # navigation.ts — sidebar nav items + role gating
├── types/ # Shared TypeScript interfaces
├── styles/ # variables.css — all design tokens
└── App.tsx # Route definitions

---

## Key Frontend Conventions

- **All API fields stay snake_case in source code** matching Django exactly (`contact_person`, `supply_price`, etc.) — the axios interceptor in `services/api.ts` handles conversion to/from camelCase automatically at the network boundary, so components read/write camelCase.
- **Shared UI components are named exports**, e.g. `import { Drawer } from '../../components/ui/Drawer'`.
- **No shared `Button` or `EmptyState` component** — pages use plain `<button>` elements and inline empty-state markup with per-page CSS Modules, by design.
- **Route-level role gating** via `<RequireRole allowed={['owner', 'admin']}>` wrapping a route in `App.tsx`, matching (but not replacing) the backend's `permission_classes` on the corresponding endpoint. The nav item's visibility in `config/navigation.ts` follows the same role list, purely as a UI convenience — the real security boundary is always the backend.
- **AI Agent confirmation cards never execute directly.** A `propose_*` tool result renders as a card; clicking Confirm calls the exact same write endpoint the corresponding page itself would call (e.g. confirming a proposed purchase order calls `POST /purchase-orders/`, identical to submitting the New Purchase Order form).

---

## Known Limitations (disclosed, not hidden)

- No frontend test suite yet (Vitest + React Testing Library were scaffolded in the original plan but not built out this phase) — backend test coverage (69%, 71 tests) is the primary tested layer this phase.
- No component-folder restructuring pass yet (e.g. deduping `Login`/`Register` shared layout CSS) — deliberately deferred to be done once, covering all files together, rather than piecemeal mid-sprint.
- Stripe Checkout is not fully wired — Billing's upgrade buttons show "coming soon."
- A handful of pages assume specific field-name/response shapes from endpoints not independently re-verified this session (see the backend's `API.md` for which routes carry a ⚠️).

---

## Deployment

Deploys to Vercel from the `main` branch (`vercel.json` includes an SPA rewrite so direct navigation to a deep link like `/accept-invite` doesn't 404 on refresh). Backend deploys separately to Render — see that repo's README for its own deployment notes.

---

Built by Khadija Sikander — Arbisoft Internship 2026, Phase 3. Mentor: Nasim Fatima.