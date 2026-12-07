# Reservations inbox browser review

The inbox follows the admin design guide merged in PR #220. Its phone cards use
the Bookings hierarchy. On wider screens, staff can scan dates, listings, guests,
party sizes, statuses and payments in one table. The count comes from the
filtered API total across all pages. [Issue #221](https://github.com/Amadou-dot/LodgeFlow/issues/221) ·
[Design baseline](https://github.com/Amadou-dot/LodgeFlow/pull/220)

## Responsive checks

Checked on December 6, 2026 in local headless Chromium with the browser timezone
set to `America/Los_Angeles`. The admin app used a signed local staff identity
and 31 fictional reservations in a disposable MongoDB replica set. Both themes
were checked at every width below.

| Viewport width    | Result                                                                                                                                                                           |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 320px and 390px   | One card per row. Guest and reservation links had separate touch targets. Long guest and listing names wrapped. [Phone screenshot](../screenshots/staff-reservations-phone.webp) |
| 768px and 1024px  | The staff sidebar left room for one card per row at 768px and two at 1024px. [Tablet screenshot](../screenshots/staff-reservations-tablet.webp)                                  |
| 1072px and 1440px | The six-column table fit beside the sidebar. Link text and status chips stayed inside their cells at both widths. [Desktop screenshot](../screenshots/staff-reservations.webp)   |

Document and dashboard scroll widths matched their visible widths throughout.
At a 390px viewport with the root text size increased to 125%, the long cabin
name remained visible and the page still fit. The shared header aligned to the
dashboard's 24px gutter on Reservations, Calendar, Audit history and Staff.

## Interaction checks

- Opened cabin, dining and experience details and a separate guest profile with
  the keyboard. Both links showed a focus outline. Tapping the listing and
  guest links on a phone opened their respective routes.
- Opened a March 2020 calendar at 320px. Its 256px-wide popup fit on screen.
  Selecting March 9 sent `from=2020-03-09`. An equal Before date showed a field
  error. Clearing each bound removed just its query parameter. Clearing Before
  returned focus to its picker. Escape closed the keyboard-opened calendar and
  restored focus to From. Type and status changes applied on page one.
- Verified check-in exactly on From was included and check-in exactly on Before
  was excluded. A cabin already occupied on From was excluded when its check-in
  fell earlier. The integration test also exercises each open-ended query.
- Held the list request to inspect the initial cards and table rows. Refresh kept
  the current records visible. A controlled error showed Retry, then a successful
  empty response showed the appropriate filtered or unfiltered message.
- Checked a cancelled stay, a zero total, a missing guest and missing status,
  payment and time values. The inbox shows the reservation total in the Settings
  currency alongside a separate payment label. Receipt amounts and balances
  remain available in the detail workflow.

The UI checks used Chromium touch emulation. The HTTP and database tests cover
the route contract separately. [Component tests](../../apps/admin/__tests__/components/OperationsLoadState.test.tsx) ·
[Reservation query tests](../../apps/admin/__tests__/integration/api/reservations-operations.test.ts)

## December 7 regression checks

The follow-up used headless Chromium with the same local staff and reservation
fixtures. The desktop grid and phone pager also run in the isolated HTTP gate.
[Chromium regression](../../scripts/http-smoke/booking-keyboard.mjs)

- With 25 rows, Tab entered and exited the desktop grid in one step. The arrow
  keys moved between rows and links. Enter opened the selected reservation or
  guest. At 320px, the active page highlight stayed on page 20 in a wrapped pager.
- Next retained keyboard focus during and after a delayed page change. When
  page two returned a malformed row, Back to first page recovered the dining
  results with the same date filter. [Pagination tests](../../apps/admin/__tests__/components/ReservationPagination.test.tsx)
- When a read completed halfway through entering February 15, the inbox sent
  `from=2020-02-15`. Clearing an unfinished date removed its displayed month.
  Lowercase ISO timestamps, timestamps containing a space and signed years
  reached the API unchanged. The server handled an unzoned range in its own
  timezone. [Date filter tests](../../apps/admin/__tests__/components/ReservationDateFilters.test.tsx)
- From crossed into 1899 and Before crossed into 2100. The year list opened on
  the browsed year and the day grid selected a date in 9999. A year-zero link
  kept its exact value visible and in the request. With reduced motion enabled,
  the date fields hydrated without a warning and had transitions disabled.
- Refresh retained keyboard focus through a delayed read. Additional Enter and
  Space presses issued no reads while it was pending, and Enter worked again
  when it finished. [Refresh and pagination tests](../../apps/admin/__tests__/components/ReservationPagination.test.tsx)
