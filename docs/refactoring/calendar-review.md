# Occupancy calendar browser review

[Issue #210](https://github.com/Amadou-dot/LodgeFlow/issues/210) follows the
[admin design guide](../../apps/admin/DESIGN_SYSTEM.md) merged in
[PR #220](https://github.com/Amadou-dot/LodgeFlow/pull/220). The roster uses
Bookings cards and status colors. The calendar uses the full content width
inside the dashboard gutter so the timeline can keep its date and listing
headers visible. Other operations pages keep their existing width.

## Responsive checks

Checked December 11, 2026 in local Chromium 159 with touch emulation and
reduced motion. The admin app used a signed local staff identity, a stub for
the hosted Clerk browser script and fictional data in a disposable MongoDB
replica set. The browser clock was June 1, 2030 at 04:00 UTC, still May 31
in the browser timezone of America/Los_Angeles. Today selected June 1.

| Viewport width    | Observed in light and dark themes                                                                                                                                |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 320px and 390px   | The date control and day filter fit on separate rows. Cabin, night and occupancy stayed together. [Phone turnover](../screenshots/staff-calendar-phone.webp)     |
| 768px and 1024px  | The roster fit next to the sidebar with one and two columns respectively. Long listing names wrapped. [Tablet roster](../screenshots/staff-calendar-tablet.webp) |
| 1072px and 1440px | The timeline opened on seven days. The two-week and month ranges scrolled within the table. [Desktop timeline](../screenshots/staff-calendar.webp)               |

The document and dashboard content had no horizontal overflow at these widths.
The 390px view also fit at 125% root text size. At 1440px the listing column
and date headings stayed pinned after scrolling to the last row and June 30.

## Interaction and data checks

- Tapped the date picker at 320px, selected June 2, stepped backward and forward,
  and returned to Today. Escape restored keyboard focus to the date picker.
  Month navigation crossed into July and back. Selecting a date with no arrivals
  retained keyboard focus on its header. The filter and selection survived
  resizing. The empty state offered Clear filters in both themes at 320px,
  768px and 1440px.
- Cedar's May 28 stay ended at midnight on June 1. Its departure and the
  June 1 arrival opened different bookings by touch and keyboard. Only the
  incoming stay occupied June 1. The next stay began on June 4 in a separate
  bar. The maintenance listing remained visible with its booking restriction.
- Lakeside Dining showed 10 of 10 seats at 18:00 and 3 of 10 at 20:00.
  Ridge Hike showed 8 of 8 participants across sessions. Uncapped listings
  retained their labels. Touch on dining and Enter on the experience opened
  the matching Reservations results for June 1 through the start of June 2.
- Holding the initial read exposed roster and timeline skeletons. A controlled
  500 on the dining read showed an error and Retry restored the data.

These checks used a local browser harness. Physical devices, hosted sign-in
and live data were outside this review. The [view model tests](../../apps/admin/__tests__/unit/lib/calendar-model.test.ts),
[component tests](../../apps/admin/__tests__/components/OperationsLoadState.test.tsx)
and [route tests](../../apps/admin/__tests__/integration/api/reservation-calendar-json.test.ts)
cover occupancy, selection and the [turnover contract](../api.md).
