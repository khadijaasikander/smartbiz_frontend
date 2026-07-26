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

## 2026-07-26 — Vendors Frontend

**Prompt:** Build Vendors.tsx — card grid, add/edit drawer, detail drawer with nested price-list (VendorProduct) management. Matched conventions from Inventory.tsx (named component imports, extractList helper, snake_case fields, AxiosError typing).

**Result:** Full CRUD for vendors + vendor-products from the UI. Price-list add now auto-closes the detail drawer after success.

**Changes made:** Fixed types/index.ts to use snake_case matching actual API responses (initial version incorrectly assumed camelCase conversion). Added filterset_fields=["vendor"] to backend VendorProductViewSet to support ?vendor=<id> filtering. Cherry-picked Drawer, Modal, ConfirmDialog, and ToastContext from the still-unmerged feature/inventory-page branch, since Vendors depends on them and they didn't exist on dev yet. Added missing ToastProvider wrapper in main.tsx (needed once ToastContext was pulled in).