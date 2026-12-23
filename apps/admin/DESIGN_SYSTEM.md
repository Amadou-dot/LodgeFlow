# Admin design system

## Purpose and authority

Use the established staff pages as the visual reference when designing or updating
admin UI. This guide records observed patterns and the consistency rules to apply
to future work; it does not claim that every existing screen already follows them.
It introduces no runtime tokens, shared UI package, or component rewrite.

Source reviewed on **2026-12-05**, at
[`b950d164`](https://github.com/Amadou-dot/LodgeFlow/commit/b950d164a1a0c0d2ea575f3c33a763ba66eb3c8e).
[AGENTS.md](../../AGENTS.md) governs implementation and domain behavior. Use current
source to verify contracts before changing them.

### Reference hierarchy

1. Follow this guide's explicit consistency rules and the existing HeroUI theme.
2. Compare the relevant original page and its components below at phone and desktop widths.
3. Adapt a pattern to the task and data contract; existing defects are not precedents.

| Original page                                         | What to reference                                                                |
| ----------------------------------------------------- | -------------------------------------------------------------------------------- |
| [Dashboard](<app/(dashboard)/page.tsx>)               | Section rhythm, responsive summaries, activity and chart composition             |
| [Cabins](<app/(dashboard)/cabins/page.tsx>)           | Catalog header, filters, cards, optional desktop table, loading and empty states |
| [Bookings](<app/(dashboard)/bookings/page.tsx>)       | Operational hierarchy, status chips, separate mobile cards and desktop table     |
| [Experiences](<app/(dashboard)/experiences/page.tsx>) | Catalog presentation, responsive actions and view selection                      |
| [Dining](<app/(dashboard)/dining/page.tsx>)           | Catalog consistency, details and form dialogs                                    |
| [Guests](<app/(dashboard)/guests/page.tsx>)           | Identity presentation, search, card grid and content-shaped skeletons            |
| [Settings](<app/(dashboard)/settings/page.tsx>)       | Grouped form sections, persistent draft feedback and save/discard actions        |

The Reservations inbox follows the Bookings card and table pattern. Calendar
uses a daily roster and a desktop planning timeline. Audit history and Staff
remain adoption targets. Use the original pages above as the design baseline
and preserve each operations page's data, permissions and navigation.
[Reservations browser review](../../docs/refactoring/reservations-inbox-review.md) ·
[Calendar browser review](../../docs/refactoring/calendar-review.md)

## Theme, color and typography

**Observed:** [globals.css](styles/globals.css) imports Tailwind and
[tailwind.config.mjs](tailwind.config.mjs) registers `heroui()` without a custom color
palette. [Root layout](app/layout.tsx) applies `bg-background`, `text-foreground`,
`font-sans` and a default dark theme; light mode remains supported.
[Fonts](config/fonts.ts) defines Inter for sans and Fira Code for mono; the root
currently applies the sans variable. Do not invent hexadecimal equivalents or
assume an app-wide custom token layer exists.

| Role                         | Existing vocabulary and intended use                                          |
| ---------------------------- | ----------------------------------------------------------------------------- |
| Page and primary text        | `bg-background`, `text-foreground`                                            |
| Cards and panels             | HeroUI `Card`; `bg-content1` for an equivalent existing custom surface        |
| Boundaries and table headers | `border-divider` / `border-default-200`; `bg-default-100`                     |
| Supporting text              | `text-default-600`; `text-default-500` for quieter metadata                   |
| Primary action or selection  | HeroUI `color='primary'` and `text-primary`                                   |
| Status and feedback          | HeroUI `primary`, `success`, `warning`, `danger`, `default` with a text label |

[OverviewInfoCard](components/OverviewInfoCard.tsx) has established blue, green,
purple and orange summary variants with light/dark classes. Reuse that component
for comparable metrics; its decorative palette does not redefine status semantics.

**Consistency rules:** retain the existing hierarchy and use semantic headings.
Do not reproduce the Dashboard `Title` component's paragraph element as a heading.

| Text role                | Starting point from the original pages                                          |
| ------------------------ | ------------------------------------------------------------------------------- |
| Page title               | `text-3xl font-bold`; Guests uses `text-2xl md:text-3xl`                        |
| Section or card heading  | `text-lg font-semibold`                                                         |
| Dialog heading           | `text-2xl font-bold` where appropriate to its content                           |
| Operational value / body | `text-sm` or the component's normal text size; medium weight for the identifier |
| Supporting label         | `text-xs text-default-500`; uppercase only for short field labels               |

Keep names, dates, status and amounts legible. Allow meaningful labels to wrap;
truncation needs an accessible way to recover the full value. Do not shrink all
text to fit a desktop layout on a phone.

## Layout, spacing and surfaces

**Observed:** original management headers use a title and short description,
followed by right-aligned actions on wider screens and stacked actions on phones.
Section gaps commonly use `gap-6`, `space-y-6`, or `mb-6` / `mb-8`; related controls
use `gap-2` / `gap-3`, and form grids use `gap-4`. Card bodies commonly use `p-4`;
larger form/detail sections use `p-6`. These are reference values, not new tokens.

**Consistency rules:**

- Give each page one clear title, a short purpose statement, and a primary action
  where the task calls for one.
- Keep related filters together, with the result count near the results.
- Make phone actions fit by wrapping or stacking; do not force a wide toolbar.
- The dashboard shell owns the outer page gutter. The shared operations wrapper
  owns header spacing and content width. Reservations, Calendar, Audit history
  and Staff all use this wrapper. [Dashboard layout](<app/(dashboard)/layout.tsx>) ·
  [OperationsPage](components/OperationsPage.tsx)
- Use HeroUI surfaces and restrained borders/shadows consistent with adjacent
  pages. Avoid adding a separate outer card when the contents already provide the
  necessary grouping. Do not build multiple empty frames around a card list.
- Use available desktop space for operational content. A calendar may need more
  width than a form; any exception should be scoped to that page and reviewed.

## Components and interactions

Use existing HeroUI primitives and app components when their contracts fit.
Reusing a visual pattern does not require passing an unrelated domain model into
the original component.

| Need                          | Reference                                                                                   |
| ----------------------------- | ------------------------------------------------------------------------------------------- |
| Search, sort and result count | [StandardFilters](components/StandardFilters.tsx)                                           |
| Compact booking summary       | [BookingCard](components/BookingsTable/BookingCard.tsx)                                     |
| Cabin booking status          | [bookingUtils](utils/bookingUtils.ts), HeroUI `Chip` with `variant='flat'`, `size='sm'`     |
| Secondary actions             | [BookingActionsMenu](components/BookingsTable/BookingActionsMenu.tsx), HeroUI `Dropdown`    |
| Grouped fields                | [SettingsBookingSection](components/SettingsForm/SettingsBookingSection.tsx)                |
| Save/discard feedback         | [SettingsActionsSection](components/SettingsForm/SettingsActionsSection.tsx)                |
| Bounded dialog                | [DiningModal](components/DiningModal.tsx), HeroUI `Modal` with an internally scrolling body |

The Reservations inbox also calls `getStatusColor` for dining and experience
rows. Their `pending` and `completed` statuses use the `default` color, as do
dining's `seated` and `no-show`. Keep each status label visible when reusing the
chip style. See the [Reservations inbox](<app/(dashboard)/reservations/page.tsx>)
and the [shared statuses](../../packages/database/src/config.ts).

Use a solid primary button for the main action, bordered/default buttons for
secondary actions, and light/icon buttons for compact menus. Destructive actions
use danger styling, a specific label and the existing confirmation behavior.
Keep form labels visible; placeholders alone are insufficient. Surface units and
validation beside the relevant field. Preserve draft values after a failed save.
Dialogs must fit the viewport with reachable first and last controls; avoid
competing body scrollers or controls hidden behind their footer.

### Operational links

**Intended rule:** reservation, guest and listing links inside operational rows,
cards and calendar items have **no persistent underline**. Make them discoverable
through clear names, primary color or an explicit action, plus hover and visible
keyboard-focus treatment. Preserve real link semantics and destinations; do not
replace navigation with an inaccessible click handler on a `div`.

This is not a global ban on underlines. Inline links in prose, help and explanatory
copy may retain underlines. Do not add a blanket CSS reset for every anchor.
Keep independent guest/detail/menu targets usable without triggering a parent row
action, and do not nest interactive controls inside another link or button.

## Dates and date pickers

**Observed reference:** [BookingDatesGuests](components/BookingForm/BookingDatesGuests.tsx)
uses HeroUI `DateRangePicker` from `@heroui/date-picker`, calendar values from
`@internationalized/date`, visible labels, descriptions and validation. Its
date-only form strings are parsed with `parseDate` and written with `.toString()`.
New bookings use `today(getLocalTimeZone())` as the minimum check-in. When staff
edit an existing booking and its pricing inputs are unchanged, a check-in earlier
than today remains the picker's minimum. This lets staff edit other details on a
historical stay. See the [booking form hook](hooks/useBookingForm.ts).

**Consistency rules for new or redesigned controls:**

- Use HeroUI `DatePicker` for a single date and `DateRangePicker` for a coupled
  range. The Reservations inbox uses a one-month, clearable date filter. It
  takes a nullable `CalendarDate` and leaves serialization and range rules to
  the page. [OperationsDateFilter](components/OperationsDateFilter.tsx) ·
  [Date dependency override](../../pnpm-workspace.yaml)
- Hold selected days as `CalendarDate` values / validated `YYYY-MM-DD` strings,
  not browser-local instants. For filter controls, clearing a nullable picker
  must clear the filter and omit its query parameter; clearing must not silently
  restore today's date.
- Preserve locale-aware picker display without changing the selected calendar
  day. Serialize date-only values through the existing route adapter; when that
  contract requires an instant, construct the intended UTC boundary explicitly.
  Do not convert browser-local midnight to ISO and accidentally move the day.
- Preserve **From inclusive / Before exclusive** for reservation filters. Keep
  those labels or explain the boundary equally clearly; do not silently turn
  `Before` into an inclusive end date when adopting a range picker. See the
  [query validation](lib/validations/reservation-reads.ts) and
  [reservation filtering](lib/reservation-reads.ts).
- Audit history uses **From inclusive / Through inclusive** UTC filter boundaries,
  including the end of the selected Through day. Its event timestamps currently
  display in the browser's local timezone. Keep those meanings clear and preserve
  them during a control restyle; see [Audit history](<app/(dashboard)/audit/page.tsx>)
  and the [audit route](app/api/audit/route.ts).
- Historical filters must continue to accept historical dates. Do not copy the
  booking form's `minValue`, stay-length rules, cabin-selection requirements or
  unavailable-date restrictions into search/filter controls.
- Reuse the picker's appearance and accessible interaction, not the current
  booking component's fixed two-month/400px popup, event interception or z-index
  workarounds. Choose a viewport-fitting popup and month count for each layout.
- A Today action must follow the page's declared date semantics. Calendar and
  Reservations currently use UTC; the booking form's local-today rule is not a
  general timezone policy. Changing that contract needs separate scope.

Planned cabin stay labels use [booking-stay-date](lib/booking-stay-date.ts).
Keep calendar days distinct from actual check-in/out timestamps. Cabin occupancy
ends before the checkout day; date-picker styling must not change that boundary.

## Responsive information patterns

[BookingsTable](components/BookingsTable.tsx) renders mobile cards below `md` and
a desktop table at `md` and above, sharing data, actions and pagination.
Cabins, Experiences and Dining similarly keep cards on phones even when the saved
desktop preference is a table. Use these as the default administrative pattern.

- Phone cards retain the fields needed for the task, with explicit short labels
  and clear detail/guest actions. Do not merely hide important table columns.
- Desktop tables use readable headers, aligned amounts, restrained row dividers
  and distinct action targets. Follow [BookingTableDesktop](components/BookingsTable/BookingTableDesktop.tsx)
  for visual treatment, not its fixed heights and column widths indiscriminately.
- Keep selection, filters, pagination and the current record coherent across
  layouts. CSS-hidden alternate markup must not leave duplicate focus targets.
- Essential phone workflows must not require horizontal scrolling across every
  record. [Calendar](<app/(dashboard)/calendar/page.tsx>) pairs each listing
  with the selected UTC day on narrow screens. At 67rem and wider, the timeline
  uses the full dashboard content width and pins the listing and date headers
  inside its scroll area. Preserve the selected date, listing type and filter
  when moving between these layouts.
- Use breakpoints when the content needs them; verify intermediate widths,
  lengthy names, populated and empty records, and text zoom.

## Loading, empty and error states

**Observed:** Dashboard summaries, catalog pages, [GuestGrid](components/GuestGrid.tsx)
and [BookingTableMobile](components/BookingsTable/BookingTableMobile.tsx) use
skeletons that resemble the loaded content. Some older table and page branches
still use a spinner or plain loading text; those are not the preferred page pattern.

**Intended rule:** initial page/data loading uses content-shaped skeletons: table
rows for a table, card summaries for a card list, and dated/resource rows for a
calendar. Keep the title and stable controls in place, reserve approximate loaded
geometry, and match the active responsive layout. Do not replace an entire page
with an isolated spinner. Expose one meaningful loading announcement, mark the
affected region busy, hide decorative placeholders from assistive technology and
respect reduced-motion preferences.

For refreshes, keep existing content when it still belongs to the same authorized
resource, and signal pending work locally. Never retain another session's data or
present a previous filter's results as current. Save/delete actions use the relevant
button's `isLoading` and duplicate-submission protection; they do not skeletonize
the page. Preserve existing permission checks and request-state behavior.

Distinguish no records yet from no filter matches. Offer the relevant permitted
create action for the former and Clear filters for the latter. An error is not an
empty list: retain readable error text with Retry where possible, and use
`role='alert'` for actionable failures. Keep form errors near the affected controls;
a toast may supplement them, but must not be the only way to recover.

## Data presentation and accessibility

- Reuse [formatCurrency](utils/utilityFunctions.ts) and related amount helpers;
  literal `$` concatenation in older cards is not the standard. Preserve major
  units versus cents and distinguish required deposits from received payments.
- Keep reservation status and payment state separate. Do not relabel an unknown
  value as a confirmed payment or infer extra financial details from a boolean.
- Preserve cabins' nightly occupancy, dining capacity per seating, and experience
  capacity per day. Catalog availability and booked occupancy are separate facts;
  an empty inactive cabin is not available for sale. See [reservation reads](lib/reservation-reads.ts).
- Use semantic headings, table headers, links and buttons. Keep native/HeroUI
  keyboard behavior, visible focus, meaningful icon-button names, and readable
  status text alongside color. Hover-only actions need touch and keyboard access.
- Dialogs need an accessible title, contained focus, Escape handling and focus
  restoration. Check nested menus and pickers as well as the dialog itself.
- Validate light and dark states and approximately 44px effective touch targets
  for frequently used phone controls. Do not copy inaccessible legacy handlers.

## UI PR acceptance checklist

- [ ] Names the original reference page and the scoped consistency changes.
- [ ] Preserves data, permissions, payment rules, links and date/filter semantics.
- [ ] Includes representative phone and desktop views, plus long/empty/error cases.
- [ ] Keeps critical fields and actions usable without page-level horizontal overflow.
- [ ] Uses HeroUI controls, semantic colors and the established hierarchy.
- [ ] Uses content-shaped initial loading and local action feedback.
- [ ] Verifies keyboard, focus, touch, dialog/picker fit, and light/dark readability.
- [ ] Checks actual date boundaries, historical selection and clearing when affected.
- [ ] Reports relevant component/interaction checks and any unverified browser behavior.
- [ ] Updates this guide only when an intentional, reviewed convention changes.
