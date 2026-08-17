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

## 2026-07-29 — Expense editing

**Prompt:** Expenses page only supported add/delete, no way to edit an existing expense.

**Result:** Added editingExpense state, openEditDrawer() pre-fills the form, handleSubmit branches PATCH (edit) vs POST (add). Category is required and pre-filled on edit (no "let AI suggest" option, since backend's Ollama auto-categorization only runs on perform_create, not perform_update). New Pencil edit button on each expense card.

## 2026-07-30 — Full mentor backlog: Orders/PO redesign frontend, Toast reposition, asterisk fixes, OTP-on-login, PR review round 2

**Orders redesign (feature/orders-redesign → dev):**
- Added Order Type dropdown (required), simplified status badges/labels to match backend (pending/completed/cancelled), single "Mark as Completed" transition button, added Delete Order button with confirmation
- Types updated: PurchaseOrderStatus and OrderStatus narrowed to match backend

**Toast repositioned top-center** (from Khadija's request) — Toast.module.css: bottom-right → top-center, animation direction flipped to slide down from above

**Purchase Orders redesign (feature/purchase-orders-redesign → dev):**
- New PO drawer: radio choice between "Save as Draft" and "Send to Vendor now" (sendImmediately flag), submit button label changes accordingly
- Draft POs: Send to Vendor / Edit (items locked, only vendor/date/notes editable) / Delete
- Sent POs: Mark as Received / Cancel Order
- Removed 'confirmed' from PurchaseOrderStatus type entirely

**Required-field asterisk fix:** .required-mark class had gone missing from variables.css at some point during today's merges — asterisks were rendering in default black instead of red. Re-added.

**OTP required on every login (feature/otp-on-login → dev):**
- AuthContext's login() no longer sets tokens/user directly — returns {otpRequired, email} and lets the caller decide navigation
- Login.tsx redirects to /verify-otp?email=... instead of /dashboard on successful credential check
- VerifyOTP.tsx calls refreshUser() after storing tokens, to sync AuthContext's React state immediately (without this, client-side navigation to /dashboard showed a stale unauthenticated state and bounced back to /login until a full reload)

**PR review round 2 (backend auth PR — merged straight to dev per the corrected git workflow):**
- Fixed: refresh-token queue never rejected on failure (permanent hung spinners with no error state) — added a reject callback alongside the existing resolve callback
- Fixed: missing VITE_API_BASE_URL now throws loudly at startup instead of silently 404ing every request
- Removed hardcoded "Free plan" badge (was showing false info to Pro/Enterprise customers)
- Login: distinguished server errors (5xx) from connectivity errors instead of both showing "check your connection"
- OTP countdown rebuilt on an absolute deadline (self-corrects after tab throttling/refresh) instead of a decrementing counter that reset on every mount
- Resend cooldown changed from locked-for-10-minutes to an independent 45s cooldown
- OTP inputs: aria-label per digit, aria-invalid, autoComplete="one-time-code", wrapped in fieldset/legend
- Header account menu: aria-label, aria-haspopup, aria-expanded, Escape-to-close with focus return
- Bell button explicitly disabled with a label instead of silently doing nothing
- Sidebar: aria-label="Main navigation"
- AuthContext value memoized
- Removed redundant navigate('/login') in Header's logout handler (AppShell already owns that redirect)

**Deliberately deferred, disclosed in PR reply, not silently skipped:** component-folder restructuring, full generic-typing sweep on axios calls, react-hook-form/zod adoption, TanStack Query, Register validation dedup, AuthLayout CSS dedup, design-token cleanup, Badge semantic naming, breadcrumb nav-config, NotFound/PublicOnlyRoute/route guards, otp_expires_at from backend.

**Recurring issue this session, worth noting:** several full-file replacements failed to save completely or correctly on the first attempt (partial saves, base CSS accidentally overwritten by appended-only content, stray copy-pasted terminal commands landing inside source files). Established a verification habit going forward: confirm file contents via Get-Content/grep immediately after any full-file replacement, before running any build/migration commands against it.

## 2026-07-30 — Fix: rotated refresh token discarded + queued retry missing _retry flag

**Prompt:** Checking src/services/api.ts against Nasim's original PR #1
review — the very first critical finding (rotated refresh token
discarded, causing forced logout ~2hrs into every session) was still
present despite round 1/2 fixes covering everything else in that file.

**Result:** Added persistence of data.refresh after every successful
token refresh. Added originalRequest._retry = true inside the queued
refreshSubscribers resolver, so replayed requests don't re-enter the
refresh branch on a second 401.

**Changes made:** src/services/api.ts only.

## 2026-07-30 — Fix: AuthContext generic typing + api.ts refresh-token bugs

**Prompt:** Closing out remaining items from Nasim's PR #1 review after
rounds 1/2 — found the rotated-refresh-token bug (critical) still
present, plus missing _retry flag on queued replays, plus untyped
api.get/post calls in AuthContext.

**Result:** api.ts persists data.refresh after every token refresh,
marks _retry on queued replays. AuthContext.tsx now uses
api.get<MeResponse> and api.post<LoginResponse> generics.

**Changes made:** src/services/api.ts, src/context/AuthContext.tsx.


## 2026-07-31 — Feature: Users page (invite flow) + role guards + logout confirmation

**Prompt:** Build the Users page frontend — members + pending invites
table, invite drawer, accept-invite flow for the invitee. Also:
role-based sidebar/route restrictions (Expenses and Billing hidden
from and blocked for non-owner/admin roles), and a logout
confirmation dialog shared between Sidebar and Header.

**Result:** Users.tsx (table + invite drawer + cancel-invite),
AcceptInvite.tsx (public page matching Register.tsx's validation
pattern — strength meter, confirm-password), config/navigation.ts
(single source of truth for nav, requiresRole array replacing the
old ownerOnly boolean per Nasim's PR #1 suggestion), RequiredRole.tsx
(real route-level guard, not just a hidden link), useLogoutConfirm.ts
(shared hook so Sidebar/Header behave identically — addresses Nasim's
"logout behaves differently in two places" note).

**Changes made:** src/pages/users/Users.tsx + .module.css,
src/pages/auth/AcceptInvite.tsx, src/config/navigation.ts,
src/components/auth/RequiredRole.tsx, src/hooks/useLogoutConfirm.ts,
src/components/layout/Sidebar.tsx, src/components/layout/Header.tsx,
src/App.tsx, src/types/index.ts, .env.example.

**Verified:** npm run build clean. Manual test: invite → email with
link → accept-invite → dashboard; owner sees Users/Expenses/Billing,
floor_manager sees Users only (Expenses/Billing hidden from nav AND
blocked at route level via direct URL); logout confirmation identical
from both Sidebar and Header entry points.

## 2026-07-31 — Fixes: Order detail drawer layout, customer name display

**Prompt:** Following the Orders redesign backend port, the order
detail drawer had several layout bugs: items table required
horizontal scroll to see Subtotal, drawer buttons got cut off/shifted
on narrow mobile viewports, and "Walk-in" showed even when customer
name was intentionally left blank.

**Result:**
- itemsTable: table-layout: fixed + explicit column widths + text
  truncation, so Product/Qty/Price/Subtotal all fit without scrolling
- Root-caused the mobile button-cutoff bug to document-level
  horizontal scroll dragging the fixed-position Drawer sideways
  (underlying Orders list table's min-width:600px forcing page width
  on narrow viewports). Fixed at three layers: html/body overflow-x:
  hidden (variables.css), AppShell .content overflow-x: hidden +
  min-width: 0, Drawer .content overflow-x: hidden + min-width: 0
- Added gap to .detailTotal/.breakdownRow flex rows (label/value was
  rendering with no visible space under certain widths)
- Customer name: shows just the order type when blank, instead of
  hardcoded "Walk-in · <type>"; list table shows "—" instead of
  "Walk-in" for blank customer names

**Changes made:** src/pages/orders/Orders.tsx, Orders.module.css,
src/components/ui/Drawer.module.css, src/components/layout/
AppShell.module.css, src/styles/variables.css.

**Verified:** npm run build clean at each step (confirmed new file
hashes each time, since one build was mistakenly re-pasted stale).
Visually confirmed on narrow/mobile viewport — no horizontal scroll
anywhere, all drawer content fully visible.

## 2026-08-01 — Feature: Real Dashboard page

**Prompt:** Wire up the SmartBiz Dashboard with real data from
GET /api/dashboard/stats/. Stat cards for orders today and low stock
count, financial card (expenses this month) shown only for owner/admin
with a "Coming soon" placeholder for revenue for everyone else, Top
Products (30-day) and Recent Orders lists, Low Stock Alerts section.

**Result:** New src/pages/dashboard/Dashboard.tsx + Dashboard.module.css.
Added DashboardStats/TopProductStat/DashboardFinancial types to
types/index.ts. Replaced the PlaceholderPage on the /dashboard route
in App.tsx with the real component.

**Changes made:** src/pages/dashboard/Dashboard.tsx (new),
src/pages/dashboard/Dashboard.module.css (new), src/types/index.ts,
src/App.tsx.

**Verified:** npm run build clean. Manually confirmed real stat
values, top products, recent orders, and low stock alerts render
correctly for an owner account; financial card shows expenses total
for owner/admin.

## 2026-08-02 — Feature: AI Assistant chat page

**Prompt:** Build a minimal chat UI for the AI Insights Agent -
streams the SSE response from POST /api/ai-agent/ask/ and displays
it as a growing assistant message bubble.

**Result:** New src/pages/ai-assistant/AIAssistant.tsx +
AIAssistant.module.css. Uses raw fetch() with a manual SSE parser
(splitting on \n\n, reading `data: {...}` lines) rather than the
shared axios instance - axios's browser adapter doesn't stream
response bodies incrementally the way this endpoint needs. Token
refresh-on-401 is NOT handled in this flow (that logic lives in
api.ts's interceptor) - acceptable for this first pass, worth folding
in later if long chat sessions hit token expiry mid-stream.

Restricted to owner/admin: added requiresRole: ['owner', 'admin'] to
the AI Assistant nav item in config/navigation.ts, and wrapped the
route in RequiredRole in App.tsx - matches the backend's IsAdmin gate
on the agent endpoint (AI insights = Owner/Admin only per the
project's original role table).

**Changes made:** src/pages/ai-assistant/AIAssistant.tsx (new),
src/pages/ai-assistant/AIAssistant.module.css (new),
src/config/navigation.ts, src/App.tsx.

**Verified:** npm run build clean. Live end-to-end test - question
sent, SSE chunks streamed in and rendered token-by-token in the
assistant's chat bubble, correct PKR currency and accurate figures
in the final report (backend fixes: model switch to openai/gpt-oss-
120b, hallucinated-argument filtering, currency instruction in system
prompt).

## 2026-08-03 — Feature: Settings page frontend (5 sections)

**Prompt:** Build the Settings page frontend - Business Profile, Your
Profile, Security (change password), Notifications (placeholder),
Danger Zone (deactivate/reactivate business), consuming the new
Settings backend endpoints.

**Result:** New Settings.tsx with a section-nav layout. Business
Profile is read-only for non-owner/admin roles (matches backend's
IsAdmin write gate). Your Profile excludes email from editing (JWT
identity, no re-verification flow exists). Security is a straightforward
change-password form. Notifications is a "coming soon" placeholder,
matching the Header bell's precedent. Danger Zone shows Deactivate
(owner only) or Reactivate depending on business.isActive, with a
ConfirmDialog before deactivating and an automatic logout after (since
a deactivated business blocks every gated action immediately - staying
on the page would just 403 on the next request).

**Caught mid-build:** business.isActive was always undefined on the
frontend because BusinessSerializer (used by /me/) never included
is_active at all - Danger Zone always showed "Reactivate" regardless
of the real database state. Fixed on the backend (separate PR:
feature/settings-serializer-fix), not a frontend bug.

**Changes made:** src/pages/settings/Settings.tsx (new),
Settings.module.css (new), src/types/index.ts (Business gained logo/
isActive fields), src/App.tsx (wired in real Settings page).

**Verified:** npm run build clean. Full lifecycle tested live -
Business Profile edit/save/persist, Your Profile edit/save (sidebar
avatar updates), password change (confirmed by re-login with new
password), Danger Zone deactivate -> logged out -> reactivate ->
access restored. Also tested as non-owner: Business Profile read-only,
Danger Zone shows "owner only" message instead of the button.

## 2026-08-03 — Feature: Billing page frontend

**Prompt:** Build the Billing page frontend - real usage data (current
plan, products/orders/team members/AI insights vs limits with progress
bars), plus a static 3-tier plan comparison with "Upgrade" buttons that
show a "coming soon" toast (full Stripe checkout deferred).

**Result:** New Billing.tsx consuming GET /api/billing/current-plan/.
Fixed a role-restriction mismatch caught while building this: config/
navigation.ts and App.tsx's RequireRole both had Billing scoped to
['owner', 'admin'], but the backend's CurrentPlanView uses IsOwner only
(matches the project's documented role table - Billing is Owner-only,
stricter than most other admin-accessible sections). Narrowed both to
['owner'] so the nav/route restriction actually matches what the API
allows, rather than showing admin users a page that would 403 the
moment it tried to load.

**Changes made:** src/pages/billing/Billing.tsx (new),
Billing.module.css (new), src/types/index.ts (CurrentPlanResponse,
PlanUsageItem), src/config/navigation.ts, src/App.tsx.

**Verified:** npm run build clean.

## 2026-08-03 — Fix: sidebar scrolled away with page content on any tall page

**Prompt:** On every page with enough content to scroll, the sidebar's
dark background would run out partway down, leaving blank page
background beneath it - sidebar should stay fixed, only the content
area should scroll.

**Root cause:** AppShell.module.css's .shell only had min-height: 100vh
(not a locked height + overflow: hidden), so the whole shell grew to
match tall page content rather than staying pinned to one viewport.
Sidebar.module.css's .sidebar had a hardcoded height: 100vh, which ran
out once .shell grew past one viewport's height - confirmed via
DevTools: .shell's computed height was 1226px on Dashboard while
Sidebar stayed locked at ~900px (100vh), leaving ~300px of blank
background visible below it.

**Fix:** .shell now uses height: 100vh + overflow: hidden (a real
locked container instead of min-height). Sidebar's height changed
from 100vh to 100% - now fills whatever .shell's actual height is via
normal flex stretch, rather than assuming .shell always equals the
viewport. .content's existing overflow-y: auto now finally creates a
real internal scrollbar instead of letting the whole document grow
taller than the viewport. Mobile's position: fixed sidebar override
(untouched) is unaffected since it anchors to the viewport directly.

**Changes made:** src/components/layout/AppShell.module.css,
src/components/layout/Sidebar.module.css.

**Verified:** Tested live on Billing (long page) and Dashboard -
sidebar background now stays full-height and visually fixed
regardless of scroll position, only the content area scrolls.

## 2026-08-03 — Feature: Purchase Order Unit Cost auto-fills from Inventory

**Prompt:** When selecting a product on a new Purchase Order, Unit
Cost should auto-populate from the product's existing cost_price in
Inventory, rather than requiring manual entry every time - still
editable afterward for a vendor-specific override.

**Result:** New handleProductSelect() function looks up the selected
product and pre-fills unitCost from product.costPrice at the moment
of selection only (not on every keystroke), so a manually-typed
override is never silently overwritten. Wired into the product
<select>'s onChange in place of the generic updateItemRow call.

**Changes made:** src/pages/purchase-orders/PurchaseOrders.tsx.

**Verified:** Tested live - selecting a product with a known
cost_price immediately populates Unit Cost; manual override still
works afterward.

## 2026-08-04 — Fix: AcceptInvite email field is now locked when pre-filled from the invite link

**Prompt:** The email field on the accept-invite page was fully
editable even when it arrived pre-filled from a real invite link -
an invitee could change it to a different address before submitting,
which doesn't make sense since the invite/code are tied to a specific
email server-side.

**Result:** Added an isEmailLocked flag derived from whether the
email query param was actually present in the URL. When true, the
email input is readOnly (not disabled - disabled inputs render
visually washed-out and can behave inconsistently with form
submission in some edge cases, whereas readOnly keeps the value fully
intact while blocking edits) and a hint ("This invite is for this
email address.") shows below it. Falls back to a fully editable,
empty field if someone lands on the page with no query param at all
(e.g. typed the URL by hand), so the page still degrades usefully
rather than permanently locking an empty field.

**Changes made:** src/pages/auth/AcceptInvite.tsx, Register.module.css
(added .hint class if not already present).

**Verified:** npm run build clean. Tested both paths live - a real
invite link locks the email field with the hint shown; navigating to
/accept-invite with no query param leaves it empty and editable.

## 2026-08-04 — Fix: Billing upgrade buttons disabled (not just a toast)

**Prompt:** Disable the Billing page's "Upgrade" buttons entirely
rather than leaving them clickable with a "coming soon" toast, since
plan upgrades aren't implemented yet.

**Result:** Buttons now render as disabled with a "Coming Soon" label
and a title/aria-label tooltip explaining why - same convention
already used for the Header's notification bell. Removed the now-
unused handleUpgradeClick handler and useToast import/usage.

**Changes made:** src/pages/billing/Billing.tsx.

**Verified:** npm run build clean. Tested live - non-current-plan
cards show a disabled "Coming Soon" button instead of a clickable
"Upgrade" button.

## 2026-08-04 — Fix: renamed "Danger Zone" to "Delete/Deactivate Account"

**Prompt:** Rename the Settings section label from "Danger Zone" to
"Delete/Deactivate Account" - clearer, more descriptive labeling.
No functional change - the underlying deactivate/reactivate logic
and internal 'danger' section id are untouched.

**Changes made:** src/pages/settings/Settings.tsx (nav label + card
heading text only).

**Verified:** npm run build clean. Tested live - Settings sidebar nav
and card heading both show the new label.

## 2026-08-04 — Feature: Currency and Timezone dropdowns in Settings

**Prompt:** Replace free-text Currency/Timezone inputs in Business
Profile with dropdowns - too many valid options to type correctly by
hand.

**Result:** Used Intl.supportedValuesOf('currency') and ('timeZone')
- real, standard, zero-maintenance lists built into the browser,
rather than a hand-curated list that would be incomplete or go stale.
Falls back to a small safe list on older browsers without support.
Defensive guard: if a business's saved value somehow isn't in the
standard list, it's still shown as a selectable option rather than
silently changing on open.

**Changes made:** src/pages/settings/Settings.tsx.

**Verified:** npm run build clean. Tested live - both fields render
as dropdowns with the business's current values pre-selected
correctly, saving still works.

## 2026-08-04 — Feature: removed SKU field from Product forms/display

**Prompt:** Remove SKU from the Add/Edit Product form and product
card display, matching the backend removal.

**Result:** Removed sku from ProductFormState, EMPTY_FORM,
openEditDrawer, the create/edit payload, validation message, the
product card's SKU line, and the form's SKU input field. Removed
sku from the Product type.

**Changes made:** src/pages/inventory/Inventory.tsx,
src/types/index.ts.

**Verified:** npm run build clean. Tested live - Add/Edit Product
form no longer shows SKU, product cards no longer display it,
creating a product succeeds without it.

## 2026-08-04 — Feature: Create Order disabled when product is out of stock

**Prompt:** Disable the "Create Order" button when the selected
product has zero stock, and prevent selecting an out-of-stock product
in the dropdown in the first place.

**Result:** Product dropdown options are now disabled (greyed, shows
"(out of stock)") when currentStockCached <= 0. Submit button is
disabled and shows "Out of stock" if any selected row's product has
zero stock. This is a UX guard only - the backend's create() already
validates stock server-side and returns a proper error if bypassed
(e.g. two tabs racing to buy the last unit).

**Changes made:** src/pages/orders/Orders.tsx.

**Verified:** npm run build clean. Tested live - out-of-stock products
show disabled in the dropdown, submit button correctly disables.
## 2026-08-04 — Feature: skeleton loaders replace "Loading X..." text across all pages

**Prompt:** Replace plain "Loading X..." text with proper skeleton
loaders on every page, for better perceived performance while
investigating a real backend slowness issue separately.

**Result:** New shared Skeleton component (Skeleton.tsx +
Skeleton.module.css) with a pulsing shimmer animation - composable
primitives (SkeletonStatCard, SkeletonTableRow, SkeletonCard) rather
than a bespoke pixel-perfect skeleton per page. Applied to Dashboard,
Orders, Purchase Orders, Billing, Inventory, Vendors, Expenses, Users.

**Changes made:** src/components/ui/Skeleton.tsx (new),
Skeleton.module.css (new), and the loading-state JSX in all 8 page
files listed above.

**Verified:** npm run build clean (after fixing 3 broken import
statements that landed without their imported names during editing -
caught via the yellow unused-import warnings, not silently missed).
Tested live - all 8 pages show skeleton shimmer instead of plain text
while loading.

**Note:** the underlying backend slowness investigation (login taking
~3s+, general page loads feeling slow) is still open - this only
improves the loading EXPERIENCE, not the actual root cause. Next step
was going to be checking GET /api/auth/me/ timing precisely, but
initial local measurements didn't reproduce the reported severity -
needs a fresh diagnostic pass.

## 2026-08-04 — Feature: Sidebar shows username below name

**Prompt:** "Username not syncing to sidebar" turned out not to be a
sync bug - Sidebar never displayed username anywhere at all, only
firstName/lastName. Added a small @username display since that's
genuinely useful and was the actual gap.

**Result:** Sidebar now shows "@username" in muted small text below
the name, only when user.username is set (it's optional). This also
validates the existing refreshUser()->AuthContext->Sidebar re-render
chain works correctly, since the new field updates immediately after
saving in Settings.

**Changes made:** src/components/layout/Sidebar.tsx,
Sidebar.module.css.

**Verified:** npm run build clean. Tested live - setting a username in
Settings shows "@username" in the sidebar immediately after save;
clearing it back to empty removes the line cleanly.

## 2026-08-04 — Fix: stale "out of stock" state on Orders page

**Prompt:** Adding stock via Inventory didn't reflect on the Orders
page's New Order drawer until a full page refresh - a product shown
"out of stock" stayed that way even after restocking, until reload.

**Result:** products was only fetched once, in a useEffect on page
mount - openNewOrderDrawer() reused whatever was already in state,
which went stale the moment stock changed elsewhere (Inventory,
Purchase Orders receiving) while the Orders page was left open.
Now refetches products every time the drawer opens, not just on
mount - the moment stock accuracy actually matters, without needing
constant background polling.

**Changes made:** src/pages/orders/Orders.tsx.

**Verified:** Tested live - added stock via Inventory in a separate
tab, returned to an already-open Orders tab without refreshing,
opened New Order - product correctly showed updated stock/became
selectable without a page reload.

## 2026-08-04 — Feature: Sidebar/Header persist across navigation (layout route)

**Prompt:** Sidebar should stay fixed when navigating between pages -
only the page content should refresh, matching Nasim's own review ask
("persist side bar").

**Result:** Converted from per-route AppShell wrapping (every single
route element wrapped its own separate <AppShell><Page /></AppShell>,
so React Router fully remounted Sidebar/Header on every navigation)
to a single React Router layout route: one <Route element={<AppShell />}>
wrapping all authenticated child routes, AppShell renders <Outlet />
instead of {children}. Sidebar/Header now genuinely persist - only
the Outlet's content swaps.

**Bug found and fixed along the way:** Header's account dropdown
"Profile"/"Settings" links used plain <a href> tags, which trigger a
full BROWSER page reload (completely bypassing React Router) -
remounting everything regardless of the layout-route fix. Swapped
for React Router's <Link>.

**Enhancement:** "Profile" now deep-links to Settings' Your Profile
section specifically via ?section=profile, instead of defaulting to
Business Profile. Settings.tsx reads this from useSearchParams on
mount AND re-syncs via a useEffect on searchParams changes - the
useEffect is now necessary because Settings.tsx no longer remounts
when navigating to it a second time from a different page (a direct
consequence of the persistence fix), so a plain useState initializer
alone wouldn't react to the URL changing.

**Changes made:** src/App.tsx (nested layout route), AppShell.tsx
(children->Outlet), Header.tsx (Link instead of <a>, deep-link query
param), Settings.tsx (reads + re-syncs from ?section=).

**Verified:** npm run build clean. Tested live - navigating between
pages no longer remounts/flickers the sidebar, clicking Profile/
Settings from the Header dropdown no longer causes a full page
reload, Profile correctly deep-links to Your Profile even when
clicked repeatedly from different pages.

## Aug 5 — Delete Category UI (Manage Categories drawer)

**Prompt:**
Wire up the delete-category button in the Manage Categories drawer — state vars, handlers, and list UI for existing categories with delete buttons on non-global categories only.

**Result:**
- Manage Categories drawer now lists all existing categories alongside the create form
- Global categories show a "Global" tag instead of a delete button
- Custom categories get a delete button → ConfirmDialog → DELETE request
- Backend PROTECT constraint (Category→Product) surfaces as a 409 toast when a category is still assigned to products

**Changes made:**
Added categoryList/categoryListRow/categoryGlobalTag/categoryDeleteButton JSX using existing CSS classes (no new CSS needed). Added second ConfirmDialog for category deletion. Verified in browser — tested delete on empty category (succeeds) and category with products assigned (blocked, 409 toast shown).

## Aug 5 — Vendor-Filtered Purchase Orders + Supply Price Autofill

**Prompt:**
Extend Purchase Order creation so selecting a vendor filters the product dropdown to only that vendor's VendorProduct price-list entries, and Unit Cost auto-fills from that vendor's supply_price instead of the product's general Inventory cost_price.

**Result:**
PurchaseOrders.tsx now fetches /vendor-products/ alongside vendors/products, filters item-row product options by vendor, autofills unit cost from the matched VendorProduct, resets item rows on vendor change, and shows an empty-state message when a vendor has no price-list entries yet.

**Changes made:**
Built on an existing stale branch (feature/po-unit-cost-autofill) that had partial unit-cost-from-Inventory logic — replaced with vendor-specific supply_price logic. Branch renamed to feature/po-vendor-integration to reflect final scope. Discovered and fixed a missed-file bug where category-list CSS from a prior delete-category PR never got committed.

---

## Aug 5 — Vendor "Manage Products" UI Fixes

**Prompt:**
Fix three UX issues found while testing vendor-price-list integration: the price-list drawer was only reachable by clicking the whole vendor card (no visible button), the add-to-price-list form was missing required-field asterisks and had a default Lead Time value that looked pre-filled, and the drawer closed after adding one product instead of allowing multiple adds in a row.

**Result:**
Added an explicit "Manage Products" button per vendor card, added required-field asterisks + placeholder text to the price-list form, removed the drawer-closing bug so multiple products can be added in one session, renamed "Price List" section to "Products & Pricing" for clarity.

**Changes made:**
Vendors.tsx, Vendors.module.css. Also fixed a stale stock-status badge bug in Inventory.tsx found in the same session — badge wasn't recalculating after a manual stock adjustment until a full page refresh; added client-side computeStockStatus() mirroring backend logic.

---

## Aug 5 — Vendor Phone Country-Code Dropdown

**Prompt:**
Add a country-code dropdown to the vendor phone field (defaulting to +92 Pakistan) instead of a single free-text phone input.

**Result:**
Vendor form now splits phone entry into a code select + local number input, joined into one string on submit. On edit, attempts to parse the existing stored value's prefix; falls back to +92 with the raw value shown if no known code matches (handles pre-existing unprefixed numbers).

**Changes made:**
Vendors.tsx, Vendors.module.css. No backend/model changes — Vendor.phone remains a single CharField.

---

## Aug 5 — AI Agent Write Actions (Propose-Then-Confirm)

**Prompt:**
Give the AI Assistant the ability to create orders, purchase orders, add vendor products, adjust stock, and add expenses via natural language, in addition to its existing 8 read-only reporting tools.

**Result:**
Implemented as propose-then-confirm rather than direct execution, preserving the architecture's "agent is read-only, no mutations" principle: 5 new propose_* backend tools validate requests and return structured drafts only. Frontend renders drafts as confirmation cards; a real authenticated Confirm click executes through the app's existing, already-reviewed write endpoints (PO creation, vendor-products, adjust-stock, expenses, orders) — the agent itself never calls .save()/.create().

**Changes made:**
AIAssistant.tsx rebuilt: confirmation cards with Confirm/Cancel per proposal type, lightweight markdown rendering for report answers (headings/bullets/bold), tools-used chip row, error-state message bubbles. Iterated through three real bugs found during testing: duplicate vendor-product constraint surfaced as raw DB error (fixed with a pre-check), expense category free text not matching real CATEGORY_CHOICES (fixed with normalized matching against Expense.CATEGORY_CHOICES), and an unrelated crash on read-only inventory-status queries (hardened with try/except at the tool, agent-loop, and SSE-stream layers so failures degrade to a visible chat error instead of a dead request — root cause still not diagnosed, flagged for follow-up).

---

## Aug 5 — AI Assistant Chat History Persistence

**Prompt:**
Chat history was lost on page refresh — fix so past conversation persists.

**Result:**
Chat now rehydrates from existing InsightReport rows on mount via a new GET /ai-agent/history/ endpoint. Historical turns render read-only (no confirm buttons) since InsightReport doesn't store the proposals list, and a stale unconfirmed draft shouldn't be actionable after the fact regardless.

**Changes made:**
AIAssistant.tsx — added history fetch on mount, loading state, InsightReportHistoryItem type. No new model needed; reused InsightReport, which was already being written on every turn.

## Aug 5 — Public Marketing Landing Page

**Prompt:**
Build a public marketing website (Home/Features/Pricing/About → Start for Free → Register) — a stretch item from the Tier 4 backlog, "wanted if time allows."

**Result:**
Built as a single scrollable page rather than four separate routed pages (Hero, Features, How It Works, Pricing, Footer as sections) — same content, far less build/test time, and standard for this scale of marketing site. Mounted at "/". Pricing figures pulled directly from the real PLAN_LIMITS values already in use for plan gating, not invented. Signature hero visual is a receipt-style panel showing a sample order, a low-stock flag, and an AI reorder suggestion — grounded in the actual product (cafés/salons/shops) rather than a generic dashboard screenshot or abstract gradient hero.

**Changes made:**
New src/pages/marketing/Landing.tsx + Landing.module.css. App.tsx: added a RootRoute wrapper at "/" that checks sessionStorage for an existing access_token — a returning logged-in user skips the marketing page and goes straight to /dashboard instead of seeing it on every visit. All other routing unchanged; "*" still falls through to /dashboard's existing auth-redirect behavior.

## Aug 5 — Expenses AI Enhancement: Insights Banner + Filters

**Prompt:**
Same problem from the frontend side — the AI-categorized/manual split on each expense card existed but was never actually visible or filterable, so users had no reason to notice or trust the AI feature was doing anything.

**Result:**
Insights banner at the top of Expenses, loading every time the page opens: period totals, % change, top category, and a narrative sentence — stats render near-instantly, narrative fills in a moment later from its own request, so a slow AI call never blocks the fast numbers. Week/Month toggle switches both. Added real filters: category, date range (This Week/Month/Last 30 Days/All Time), and an AI-Categorized vs Manual toggle — this last one is the actual fix for "not used," since it makes the existing background categorization checkable for the first time instead of silently invisible.

**Changes made:**
Expenses.tsx — separate loading states for stats vs narrative, period toggle, filters applied via useMemo over the existing expense list (no new list endpoint needed). Also fixed an unrelated bug found during testing: Recharts' pie-chart hover showed a stray black focus-outline box (a known Recharts accessibility-outline quirk, not specific to this codebase) — suppressed via a scoped :global() CSS override in Expenses.module.css, keyboard focus behavior left untouched.

## Aug 5 — Login/Register OTP UI: Reassuring Copy

**Prompt:**
Login, Register, and Verify OTP sometimes took noticeably longer than other times, and the UI just said "Logging in..."/"Registering..." with no context — enhance so it's clearer what's happening (e.g. "OTP sent, you'll receive it soon") and investigate the inconsistent timing itself.

**Result:**
Root cause was on the backend — response time was tied directly to SendGrid's variable API latency, since the email send happened synchronously before the response returned. Fixed there (see backend prompts.md) via a background thread, so response times are now consistently fast rather than randomly slow.

On the frontend, added reassuring copy to match the now-fast-but-still-not-instant wait: Login's submit button reads "Sending your code..." instead of a bare "Logging in...", with a short hint line underneath explaining what's happening. VerifyOTP shows a temporary "your code is on its way, usually within a few seconds — check spam if not" banner on page load, which fades out after 20 seconds once the email has almost certainly arrived, and updates to a clearer resend confirmation message.

**Changes made:**
Login.tsx/Login.module.css — button copy + loadingHint text under the submit button while isLoading. VerifyOTP.tsx/VerifyOTP.module.css — showArrivalHint state (auto-dismisses via setTimeout), arrivalHint banner, updated resend success message copy. Still need to apply the same treatment to Register.tsx — not yet shared in this conversation.

## Aug 6 — Draft Purchase Order Item-Editing

**Prompt:**
Same gap from the frontend — the edit drawer for a draft PO disabled every item-row control (product select, quantity, unit cost, add/remove buttons), so items could never actually be changed after creation despite the vendor/date/notes fields being editable.

**Result:**
Removed the disabled={!!editingPO} guards on all item-row controls and the add/remove-item buttons. handleSavePO now sends items in the PATCH payload when editing, matching what create already sent. One edge case handled: if editing an older draft whose vendor's price list has since changed (e.g. a product was removed from it), that product still needs to remain visible/selectable in its own row — otherwise opening an old draft could silently blank out a legitimate existing line item. Added a productOptions memo that keeps any product already on an item row available as an option, even if it's no longer in the vendor's current filtered price list.

**Changes made:**
PurchaseOrders.tsx — removed disabled attributes from item-row inputs/selects/buttons, added items to the PATCH payload, added the productOptions memo. No CSS changes needed.

## Aug 6 — Financial Summary (Frontend)

**Prompt:**
Frontend half of the Financial Summary page, plus a preview card on the main Dashboard.

**Result:**
New Financial Summary page (Revenue, COGS, Gross Profit, Expenses, Net Profit stat cards) with a Week/Month/All Time toggle, matching the Expenses page's existing period-toggle pattern. Route-gated via RequireRole (owner/admin), nav item added to Sidebar via config/navigation.ts, hidden entirely for other roles.

Also added a "Financial Summary" preview card to the main Dashboard (Revenue + Net Profit for the current month, with a "View Full Summary" link) — fetched as its own independent request, not folded into the main dashboard stats call, so a slower financial computation never delays the rest of the Dashboard from rendering. Gated on user.role directly via useAuth() rather than relying on a side effect of a different endpoint's response shape.

**Changes made:**
New src/pages/finance/FinancialSummary.tsx + FinancialSummary.module.css. App.tsx — new /financial-summary route wrapped in RequireRole. config/navigation.ts — new nav item between AI Assistant and Billing. Dashboard.tsx/Dashboard.module.css — new financial preview card, independently loaded and gated.

## Aug 6 — VerifyOTP UI Polish

**Prompt:**
VerifyOTP page felt empty/unbranded compared to Login and Register — add SmartBiz branding. Also, pressing Enter while typing the code should submit, same as clicking Verify.

**Result:**
Added a "SmartBiz" logo (linked to the landing page) and a shield icon above the heading, matching the visual identity established on Login/Register. First attempt placed the logo as a sibling above the card, which broke — the page's .container isn't a centered flex column, so the logo rendered off to the side rather than aligned with the card. Fixed by moving the logo inside the card itself, so it inherits the card's own centered layout regardless of the outer container's behavior.

Added an Enter-key handler on the OTP digit inputs — pressing Enter now submits immediately (guarded by the same isVerifying/isExpired checks as the Verify button), rather than requiring a click.

**Changes made:**
VerifyOTP.tsx — brandLogo Link + iconCircle added inside the card, handleKeyDown extended to check for Enter. VerifyOTP.module.css — .brandLogo, .iconCircle rules appended.

## Aug 6 (late, pre-demo) — Sticky header root cause, pricing coming-soon, AI Assistant fixes

**Prompt:**
Pre-demo pass: marketing page header not sticky, paid pricing plans need a "coming soon" state (Stripe Checkout isn't wired), AI Assistant not retaining conversation memory, and AI Assistant opening scrolled to the oldest message instead of the most recent.

**Result:**
Sticky header took three attempts to fully root-cause — a real lesson in how subtle `overflow` bugs can be. First pass removed `overflow-x: hidden` from Landing's own `.page` class (a real but insufficient fix). Second pass found `overflow-y` was implicitly `auto` on `body` in the global stylesheet, also fixed. Still didn't work — direct browser measurement (position tracked scroll offset 1:1 despite computed style correctly reporting `sticky`) proved the real cause: a documented cross-browser bug where an `overflow` value declared directly on `<html>` silently disables `position: sticky` for every descendant on the page, even though nothing about the sticky element's own CSS is wrong. Fixed by moving `overflow-x: hidden` from `html, body` to `body` only.

Pricing: Pro/Enterprise plans now show a disabled "Coming Soon" state instead of a working "Start for Free" link, matching Billing page's existing pattern.

AI Assistant: now sends prior conversation turns alongside each new message (paired with the backend's new history parameter). Chat area now auto-scrolls to the bottom on load and on every new message, instead of opening on the oldest message.

**Changes made:**
src/styles/variables.css — overflow-x moved from `html, body` to `body` only (root cause fix). src/pages/marketing/Landing.module.css — removed overflow-x from .page (earlier, insufficient fix, kept as harmless), added .ctaDisabled. src/pages/marketing/Landing.tsx — added comingSoon field to PLANS, conditional disabled span vs Link in pricing CTA. src/pages/ai-assistant/AIAssistant.tsx — historyToSend built from current messages before each send, chatAreaRef + scroll-to-bottom effect.

## Aug 6 (late) — PO cancellation: vendor notification email + 24-hour window

**Prompt:**
Confirmed PO-to-vendor email now works in production. Two follow-ups: (1) cancelling a sent PO doesn't notify the vendor at all, (2) add a business rule limiting cancellation to within 24 hours of sending.

**Result:**
Added a cancellation-notice email (reusing the same defensive SendGrid pattern as the existing send-to-vendor email — never blocks the cancel action itself if the email fails, skips silently if no vendor email or notifications are disabled). Added a 24-hour window check based on sent_at, not created_at — a draft PO was never communicated to the vendor, so nothing's been committed to yet and it stays cancellable anytime; only a sent PO past 24 hours since sending is blocked, with a clear error message rather than a generic failure. Frontend's cancel handler updated to surface that real backend message instead of a generic toast.

**Changes made:**
apps/vendors/views.py — new _send_cancellation_email() helper, cancel() action now checks hours since sent_at before allowing cancellation (drafts exempt), fires the cancellation email only when the PO being cancelled had actually been sent. src/pages/purchase-orders/PurchaseOrders.tsx — confirmCancel now uses extractFirstError to surface the real backend error message.

## Aug 7 (post-demo) — Gate vendor price-list row actions for employees

**Prompt:**
"Create PO" and the remove-from-price-list icon on each vendor product row were visible to every role, including employees who shouldn't be able to trigger either.

**Result:**
Both buttons wrapped in the existing canManage check, matching the pattern already used elsewhere on this page (Add Vendor). Employees now see the read-only price-list detail with no write actions available on it.

**Changes made:**
Vendors.tsx — canManage gate added around both buttons in the vpRowActions block.

## Aug 17 (post-demo) — AI Agent order proposals show discount/tax/delivery breakdown

**Prompt:**
Pairs with the backend discount/delivery support — proposal card needed to display the breakdown and pass the fields through on confirm.

**Result:**
Order proposal cards now show discount/tax/delivery rows when non-zero, and confirming passes those fields to the real order-creation endpoint.

**Changes made:**
AIAssistant.tsx — confirm handler + proposal card display updated.

