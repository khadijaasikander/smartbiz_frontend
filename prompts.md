## 2026-07-23 — Frontend Foundation Files

**Prompt:** Create .env, variables.css, and types/index.ts for SmartBiz frontend.

**Result:** CSS variable system matching brand colors. TypeScript
interfaces for all models (Auth, Billing, Inventory, Vendors, Orders,
Expenses, Employees, AI Agent) matching Django models field-for-field.

## 2026-07-23 — Auth Events Bridge

**Prompt:** Create utils/authEvents.ts — CustomEvent bridge so
axios interceptor can notify React of forced logouts.

**Result:** dispatchAuthEvent() and subscribeToAuthEvents() using
native browser CustomEvent. No React dependency inside services/api.ts.

## 2026-07-23 — Routing Skeleton

**Prompt:** Create App.tsx with React Router v6 — public routes
(login/register/verify-otp) and protected routes (dashboard,
inventory, vendors, orders, expenses, employees, ai-assistant,
billing, settings) guarded by ProtectedRoute + AuthContext.

**Result:** Placeholder pages render correctly. Unauthenticated
visits to protected routes redirect to /login. Root path redirects
to /dashboard -> /login when logged out.

## 2026-07-23 — Frontend Core Skeleton Complete

**Prompt:**
Build foundational frontend layer: .env, variables.css, types/index.ts,
services/api.ts (axios + JWT interceptor + refresh), utils/authEvents.ts
(CustomEvent bridge), context/AuthContext.tsx (session state + restore),
App.tsx (React Router v6, public/protected routes).

**Result:**
Full auth plumbing verified against real backend:
- /api/auth/me/ correctly returns 401 on load when logged out
- Protected routes redirect to /login when unauthenticated
- Public routes (login/register/verify-otp) accessible without auth
- Root path redirects through /dashboard -> /login as expected

**Changes made:**
Added missing POST /api/auth/token/refresh/ to backend (simplejwt's
TokenRefreshView) — api.ts assumed this endpoint existed for silent
token refresh, wasn't in original Prompt 3 scope.

## 2026-07-23 — Login Page (Auth Trilogy Complete)

**Prompt:** Build Login.tsx — identifier (email/username) + password,
wired to AuthContext.login(), special handling for unverified accounts
with direct link to verify-otp.

**Result:** Full Register -> OTP -> Login -> Dashboard loop working
end-to-end in browser. Session persists across page refresh.

## 2026-07-24 — Responsive Sidebar (Mobile Hamburger Menu)

**Prompt:** Sidebar was hidden with no way to reopen on mobile
(<768px). Added hamburger menu button in Header, slide-in overlay
sidebar with backdrop-tap-to-close, auto-close on nav item click.

**Result:** Fully responsive shell — desktop (240px), tablet
(60px icon-only), mobile (hidden + hamburger-triggered overlay).

## 2026-07-24 — App Shell Complete (Responsive)

**Prompt:**
Build Header.tsx (breadcrumb, business name, avatar dropdown),
Sidebar.tsx (nav items, owner-only filtering, user card), and
AppShell.tsx (layout wrapper replacing ProtectedRoute). Wired into
App.tsx for all 8 protected routes. Added responsive mobile hamburger
menu with slide-in sidebar + backdrop after initial testing revealed
the sidebar had no way to reopen below 768px.

**Result:**
Complete, verified app frame — desktop (240px sidebar), tablet
(60px icon-only), mobile (hidden + hamburger-triggered overlay with
tap-outside-to-close and auto-close on nav click). Active route
highlighting, user dropdown (Profile/Settings/Logout), owner-only
"Employees" nav item filtering, unverified-user redirect to OTP page
all working. This completes the Week 5 core UI shell milestone.

## 2026-07-24 — Frontend Refactor + Sidebar UX Fixes

**Prompt:** Update types/index.ts (integer IDs, new UserRole type with
superuser/admin/floor_manager/salesperson/front_desk) and Sidebar.tsx
(owner->superuser role check) to match backend architecture refactor.
Also fixed tablet-breakpoint sidebar UX (added manual expand/collapse
toggle, bigger icons, hover tooltips) and made the "SmartBiz" logo
clickable, navigating to /dashboard.

**Result:** Verified no leftover 'owner' references project-wide.
Tablet view (768-1024px) now has a working collapse/expand toggle
instead of being stuck icon-only with no way back. Logo click-to-home
works from any page, including closing the mobile overlay on click.

## 2026-07-27 — Expenses Frontend

**Prompt:** Build Expenses.tsx — donut chart (by category, Recharts), card list, add expense drawer. Category is optional in the form; omitting it entirely (not just leaving it blank) triggers the backend's Ollama auto-categorization from the description, shown with an AI tag on categorized expenses. Employee-tier accounts should see a clear permission message rather than a generic load error, matching the backend's strict IsAdmin-only rule.

**Result:** Full CRUD working end-to-end. Donut chart aggregates totals per category from loaded expenses. Manual category selection skips AI categorization; leaving category unset lets the backend decide, with graceful fallback to "Other" already documented as a known environment limitation on this machine. Employee-tier 403 shows a friendly message instead of crashing or showing a generic error.

**Changes made:**
- Updated Expense type in types/index.ts: amount changed from number to string (matches backend's DecimalField serialization, same pattern as VendorProduct.supply_price and PurchaseOrderItem.unit_cost); added category_display, is_ai_categorized, created_at, updated_at fields that the base type was missing.
- Pulled Drawer, ConfirmDialog, and ToastContext from feature/inventory-page (not yet present on this fresh branch off feature/architecture-refactor).
- Fixed Recharts v3 Tooltip formatter type signature (removed explicit `number` param type, let TypeScript infer the correct type and cast with Number() inside instead).
- Added missing ToastProvider wrapper in main.tsx.
- Wired up the real Expenses component in App.tsx, replacing the placeholder route.
