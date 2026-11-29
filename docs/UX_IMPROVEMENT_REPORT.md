# SuperApp V2 — UX & Accessibility Improvement Report

## 1. Helper Mobile Workflow (`app/(staff)/helper/`)

- **Zero-Tap First Draft (`helper-orders.tsx`):** Helpers with no existing local drafts now automatically start on a fresh active draft instead of an empty card requiring a `"New order"` tap.
- **Debounced Typeahead Product Search (`helper-orders.tsx`):** `ManualSearch` now triggers debounced (250ms) search automatically after 2+ characters without disabling the input or clearing previous results mid-typing, while keeping explicit submit support.
- **Voice Error Recovery & Disambiguation (`voice-preview.tsx`, `voice-recorder.tsx`):** Added `"Retry transcription"` in `quick` mode on error, explicit *"Multiple matching products found — select the right SKU"* prompt, spoken quantity hint on unit mismatch, and `>= 44px` (`min-h-11`) touch targets on variant/skip controls.

## 2. Biller Desktop Counter & Printing (`app/(staff)/billing/`)

- **3-Column Counter at `lg:` (`billing-counter.tsx`):** Lowered the 3-column grid breakpoint from `xl:` (1280px) to `lg:` (1024px) so standard counter laptops/tablets show Queue, Order Review, and Bill Summary side by side.
- **Stale Banner Cleanup (`billing-counter.tsx`):** Selecting a new order or starting a new action now clears any previous `invoiceId` banner.
- **80mm Thermal Roll SKU Wrapping (`app/(staff)/billing/invoices/[id]/page.tsx`):** Added `break-all` to `item.sku_code` so 28-character generated SKUs wrap cleanly on 80mm thermal paper.
- **Touch Targets (`billing-counter.tsx`):** Added `min-h-11` to `field` inputs.

## 3. Admin & Login (`components/admin-inventory.tsx`, `components/inventory-voice.tsx`, `app/login/`)

- **Manual Fallback from Admin Voice (`inventory-voice.tsx`, `admin-inventory.tsx`):** Wired `onManual` so failed voice operations offer a one-tap switch to manual registration or catalogue search.
- **Login Pending Feedback & Touch Targets (`app/login/page.tsx`, `app/login/login-submit.tsx`):** Added `LoginSubmit` (`useFormStatus`) showing `"Signing in…"` during authentication and `min-h-11` inputs/button.
- **Install Banner Touch Target (`components/install-app.tsx`):** Increased `"Install app"` button to `min-h-11`.
- **Route Transition Skeleton (`app/(staff)/loading.tsx`):** Added loading skeleton for smoother navigation across `/helper`, `/billing`, and `/admin/*`.
