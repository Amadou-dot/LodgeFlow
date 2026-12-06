# Customer design system

## Purpose and status

This is the design contract for scoped work in `apps/customer`, the guest-facing
LodgeFlow site. It describes the intended direction for future changes and names
the existing sources to reuse. It does not claim that every current screen already
complies, authorize a global redesign, or change reservation behavior.

Source review: 2026-12-05, commit
`b950d164a1a0c0d2ea575f3c33a763ba66eb3c8e`.
The repository [agent guide](../../AGENTS.md) remains authoritative for contracts,
scope, implementation, and validation. This guide adds customer presentation rules.

## Reference journeys

The reference set follows discovery, comparison, reservation, and return visits.
These are the default references selected for this guide; no individual customer
page was designated as a complete visual standard. Reuse the relevant pattern,
then check the known drift below before copying its implementation.

| Journey or concern       | Source to inspect                                                                                                                                                           | What it establishes                                                  |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Brand and navigation     | [Root layout](app/layout.tsx), [navbar](components/navbar.tsx), [homepage](app/page.tsx)                                                                                    | Public site shell, guest navigation, editorial hierarchy             |
| Discovery and comparison | [Cabin catalog](components/CabinsListClient.tsx), [CabinCard](components/CabinCard.tsx)                                                                                     | Search/filter results, image-led cards, nightly price and capacity   |
| Cabin evaluation         | [CabinDetailClient](components/CabinDetailClient.tsx), [CabinGallery](components/CabinGallery.tsx), [CabinMobileTabs](components/CabinMobileTabs.tsx)                       | Gallery, details, amenities, and access to booking                   |
| Dining and experiences   | [DiningPageClient](components/DiningPageClient.tsx), [ExperiencesPageClient](components/ExperiencesPageClient.tsx), [PricingGrid](components/ui/PricingGrid.tsx)            | Category-specific content and catalog card layout                    |
| Reservation entry        | [BookingForm](components/BookingForm.tsx), [DiningReservationForm](components/DiningReservationForm.tsx), [ExperienceBookingForm](components/ExperienceBookingForm.tsx)     | Existing fields, date controls, summaries, and submit behavior       |
| Return visits            | [My Bookings](app/bookings/page.tsx), [cabin confirmation](app/cabins/confirmation/[id]/page.tsx), [dining confirmation](app/dining/confirmation/[id]/page.tsx)             | Guest-owned history, statuses, amounts, and next actions             |
| Loading and recovery     | [CabinSimilar](components/CabinSimilar.tsx), [availability preview](components/CabinAvailabilityPreview.tsx), [CreateAttemptRecovery](components/CreateAttemptRecovery.tsx) | Existing skeleton primitives and explicit uncertain-request recovery |

## Identity and visual foundations

The customer experience should feel inviting, calm, and easy to browse. Let lodge,
food, and activity photography establish the setting; use clear prices, dates,
capacity, and policies to support a decision. Keep staff tables, operational KPI
grids, audit vocabulary, and dense occupancy timelines in the admin application.
The homepage is currently text-led above its photographic sections; do not assume
that every page needs a full-screen background image or another marketing hero.

### Source ownership

| Concern          | Current source and rule                                                                                                                                                                                                                                                      |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Theme            | [tailwind.config.mjs](tailwind.config.mjs) installs `heroui()` without custom color overrides. [globals.css](styles/globals.css) imports Tailwind and adds scrollbar utilities; it is not a second palette.                                                                  |
| Semantic color   | Use existing `background`, `foreground`, `content*`, `default-*`, `primary`, `success`, `warning`, and `danger` roles through HeroUI/Tailwind. Do not copy computed hex values into page components.                                                                         |
| Editorial accent | [HeroSection](components/ui/HeroSection.tsx) uses `text-green-600 dark:text-green-400`; [primitives](components/primitives.ts) owns the existing green title gradient. These coexist with the default primary action color; green is not a global replacement for `primary`. |
| Typography       | [fonts.ts](config/fonts.ts) declares Inter as `--font-sans` and Fira Code as `--font-mono`. The root layout attaches Inter's variable. Fira Code's variable is not attached there; do not claim that all `font-mono` content currently uses it.                              |
| Theme behavior   | [Providers](app/providers.tsx) supplies HeroUI, next-themes, and toasts. Root layout defaults to dark; [DynamicClerkProvider](components/DynamicClerkProvider.tsx) follows the resolved theme. Both light and dark states remain supported.                                  |
| Components       | Use the installed HeroUI components, existing `components/ui` helpers, and Lucide icons. Add no second UI kit or parallel token system for a page redesign.                                                                                                                  |

Use semantic states consistently: `primary` for a main action or selection,
`success` for a verified positive state, `warning` for attention or pending states,
and `danger` for errors or destructive actions. A colored chip must include words.
Editorial green panels and price emphasis are existing brand treatments, not proof
that a reservation is confirmed or a payment has settled.

### Type, spacing, and surfaces

- Reuse [PageHeader](components/ui/PageHeader.tsx),
  [SectionHeader](components/ui/SectionHeader.tsx), and the title primitives for
  their intended hierarchy. A reservation form needs a concise heading, not a
  second landing-page hero. Keep one meaningful page `h1` and ordered subheadings.
- Title primitives range from `text-3xl` through `lg:text-6xl`. The hero uses
  `text-4xl md:text-5xl lg:text-6xl`. Homepage editorial sections use
  `SectionHeader`'s default `md` title preset (`text-[2.3rem] lg:text-5xl`).
  The dining and experience reservation forms use compact `text-xl` headings.
- Use `text-default-600` for secondary body copy and the existing muted roles for
  metadata. Keep dates, prices, selected values, and error explanations readable;
  do not reduce important information to faint captions to make a card fit.
- Use HeroUI `Card`, `CardHeader`, `CardBody`, and `CardFooter` for bounded content.
  Reuse established `gap-4`/`gap-6`, `space-y-4`/`space-y-6`, and `p-4`/`p-6`
  patterns. Marketing sections can retain their larger rhythm; forms stay compact.
- Do not wrap a whole mobile page in a padded card and then nest every record in
  another card. Use layout and headings to group content that needs no surface.
- Use existing radii and shadows from the component or nearby approved pattern.
  Do not introduce page-specific shadow, border, radius, or spacing scales.

## Layout and responsive behavior

The root shell currently uses `container mx-auto max-w-7xl pt-16 px-6`. Catalogs
use one column, then two at `md`, then three at `lg`, with `gap-6`. This is the
comparison baseline; it is not a requirement to fill every wide viewport with
more columns. Forms and confirmation content can remain narrower.

- Let one layer own the page's horizontal gutter. Account for the root shell
  before adding `container` or `px-*` wrappers; several existing pages double it.
- At phone widths, keep the complete listing title, price unit, selected dates,
  and primary action in the reading flow. Wrap metadata and controls before
  shrinking text. The page itself must not require horizontal scrolling.
- Use local horizontal movement only where it has a clear purpose, such as a
  labelled thumbnail or related-item strip. It must not hide required booking
  fields, status, payment information, or the only way to reach an action.
- Preserve the cabin detail's existing `lg` split: mobile Details/Amenities/Book
  tabs and a desktop content stack. This is a useful adaptation, not permission to
  omit essential policies or booking information from the mobile journey.
- Button groups and filter rows wrap or stack when their content stops fitting.
  Do not force the homepage hero's current single-row button layout onto phones.
- A sticky header, summary, or action must leave focused inputs and validation
  visible with the mobile keyboard open. Do not add a sticky booking bar by
  default; introduce it only with an explicit page design and overlap checks.

## Images, cards, and navigation

Use the real listing image and descriptive alternate text available from the
record or shared photo metadata. A missing image should leave a stable neutral
placeholder and the listing's text/action; it should not produce an empty link.
Do not introduce fabricated testimonials, popularity, urgency, or availability.

The current catalog cards use a reserved `h-48` image area with `object-cover`.
The cabin detail gallery uses a 16:9 hero capped at 520 px, cover crops in previews,
and `object-contain` in its lightbox. Preserve that distinction: discovery crops
help comparison, while expanded images let guests inspect the whole photograph.
Keep dimensions stable during loading and provide appropriate `sizes` with
`next/image` rather than making every image load as if it filled the viewport.

A catalog card should expose image, name, short description, useful capacity or
category metadata, price with its unit, and one main destination. Keep peer cards
comparable. Extra amenities can collapse into a labelled count; price, occupancy
limits, and the next step cannot depend on hover or an unexplained icon.

- Use a link for navigation and a button for an action. HeroUI supports the
  existing `Button as={Link}` pattern; avoid a button nested inside an anchor.
- Give each decision area one clear primary action. Use bordered/flat/light
  variants for secondary actions according to the surrounding component.
- Label the real next step: explore, view details, submit a request, reserve, or
  continue payment. Do not relabel a pending cabin request as a confirmed booking.
- Show cabin rates per night and dining and experience prices per person. The
  experience catalog grid currently places the duration after a slash beside the
  price. Show duration separately when adapting that layout. The booking form
  labels the price per person, and the server multiplies it by the participant
  count. See the [experience form](components/ExperienceBookingForm.tsx) and
  [reservation pricing](../../packages/database/src/reservation-capacity.ts).
- Keep breadcrumbs/back links available on detail and confirmation screens.
  Do not make a gallery click, whole-card click, or hover affordance the only
  route to essential content. Distinct actions remain distinct controls.

## Dates, availability, and forms

Use HeroUI `DateRangePicker` for cabin stays and `DatePicker` plus the existing
time selector where the dining flow needs a seating. Use the existing
`@internationalized/date` values and parsers. Do not add a hand-built date picker
or change date serialization as a visual cleanup.

- The cabin form already shows one month on mobile and two on wider screens.
  Keep the popover inside the viewport, with visible month navigation, a clear
  selected range, and explicit check-in/check-out language.
- [Cabin availability](lib/validations/cabin-availability-json.ts) uses UTC days
  with an exclusive end: `start <= day < end`. [Stay-date formatting](lib/booking-date.ts)
  also uses UTC. Preserve checkout boundaries and back-to-back stays.
- Dining availability requests send the selected `YYYY-MM-DD` and, once chosen,
  the seating time. Dining and experience forms submit local midnight as an ISO
  timestamp. The server counts capacity by the UTC day of that timestamp. A guest
  in Tokyo selecting `2027-01-12` looks up January 12 for dining and submits
  `2027-01-11T15:00:00.000Z`, which counts against January 11. See the
  [dining form](components/DiningReservationForm.tsx), [experience form](components/ExperienceBookingForm.tsx),
  and [capacity checks](../../packages/database/src/reservation-capacity.ts).
- Availability feedback applies to the actual selected date/range, party size,
  and dining seating. Unknown or failed availability must not appear as verified
  availability. Client feedback does not reserve capacity; the server decides.
- Keep visible labels, required/optional distinctions, helper text, and field
  errors. A placeholder is not a label. Explain a disabled submit action near
  the relevant fields instead of requiring a tooltip to discover the reason.
- Preserve entered values on recoverable errors. Show a short form-level result
  and actionable field errors; a disappearing toast alone is insufficient for
  something the guest must correct or act on later.

## Loading, empty, error, and mutation states

This is the intended state standard for touched flows, not a claim that existing
spinner-based pages have already been converted. HeroUI `Skeleton` is already
used by similar cabins, house rules, and the availability preview.

| Situation                           | Intended presentation                                                                                                                                                                                                                                            |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Initial read with a known layout    | A skeleton shaped like the relevant image/card/text region; preserve the page heading and surrounding navigation.                                                                                                                                                |
| Existing data refreshing            | Keep current content and selection visible while they still belong to the same query and authorized session, with a restrained local busy indication. Do not present an old selection's results as current or replace a usable page with a full-screen skeleton. |
| Availability lookup                 | Local checking text near the date/time/party controls. Do not show a stale positive result as if it applied to a new selection.                                                                                                                                  |
| Form submission or checkout opening | Keep the form and summary visible; show progress on the active action and prevent duplicate submits through the existing state logic.                                                                                                                            |
| Empty catalog or filtered result    | Distinguish no matching results from an unavailable catalog. Offer a relevant clear-filter or browse action.                                                                                                                                                     |
| Read failure                        | Preserve context, state what could not load, and expose an available retry or navigation path. Never convert failure into zero availability or no reservations.                                                                                                  |
| Unknown create result               | Keep the request blocked and show the existing recovery path. Do not call it a rejected request or offer an unsafe fresh submit.                                                                                                                                 |

Skeletons represent content being read, not a reservation being saved. A large
page spinner is appropriate only when the page truly cannot show useful context;
it must have an accessible loading label. Avoid fake progress percentages.
Announce meaningful results with `role="status"`/a polite live region and errors
with an appropriate alert; do not announce every skeleton or animation frame.

## Reservation, payment, and account boundaries

Presentation changes must retain [useCreateAttempt](hooks/useCreateAttempt.ts)
and [CreateAttemptRecovery](components/CreateAttemptRecovery.tsx) behavior.
A rejected request can be corrected; an uncertain result cannot be assumed safe
to repeat. A saved reservation whose checkout failed still exists. Keep its
confirmation/history path visible instead of asking the guest to book again.

Keep booking status and payment status separately named. Display total, deposit
required, amount received, and remaining amount only from the appropriate source;
a deposit obligation is not money received. Reuse the established display helpers
in [money-display](lib/money-display.ts) for their documented callers and the
shared money contracts in the root guide. Do not pass cents to a major-unit
formatter or change currency/rounding behavior during a UI pass.

The cabin cards in [My Bookings](app/bookings/page.tsx) render their own payment
badges. A card shows **Paid** when `isPaid` is true, **Deposit Paid** when only
`depositPaid` is true, and omits the badge otherwise.

[PaymentButton](components/PaymentButton.tsx) starts cabin checkout.
[ReservationCheckout](components/ReservationCheckout.tsx) opens payment from
dining and experience confirmation pages. Keep checkout attempts tied to the
initiating session and reservation. Use the reservation or payment response to
verify settlement before showing a paid state after a checkout redirect.

Public browsing and authenticated booking are different states. Explain a sign-in
requirement at the relevant action, preserve Clerk's existing flows, and do not
hide the public catalog behind a new UI-only auth gate. Keep
[CustomerHistoryCache](components/CustomerHistoryCache.tsx) and session-scoped
history behavior intact so old guest details, dialogs, or pending outcomes do not
remain visible after an account switch. UI checks never replace server access checks.

## Accessibility and interaction

- Use semantic headings, links, buttons, and labelled HeroUI controls. Preserve
  visible keyboard focus, native tab order, and the library's keyboard behavior.
- Give icon-only buttons accessible names and usable touch targets. Pair color
  with text or another perceivable state, including available/booked calendar days.
- Keep important controls visible without hover. Gallery navigation and selection
  must work with touch and keyboard as well as a mouse.
- Dialogs/lightboxes need a name, focus containment, Escape behavior, and focus
  restoration. A dark backdrop and a window key listener do not establish this.
- Honor reduced-motion preferences. Motion can explain a transition; it must not
  be necessary to read content or operate controls. Avoid auto-advancing galleries.
- Verify light/dark contrast, long names, wrapped prices, zoom, and small screens
  using realistic content. Do not infer accessibility from the component brand.

## Known drift: do not copy it as the standard

| Existing pattern                                                                           | Treatment in a future scoped change                                                                         |
| ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| Homepage has its own featured-cabin markup; `CabinCard` differs                            | Compare hierarchy and behavior before extracting a shared pattern; do not duplicate a third implementation. |
| `CabinCard` derives “Popular” from an ID; some marketing claims are static                 | Treat these as demo content/debt, not verified demand or policy. Require a real source for new claims.      |
| Green literals, title gradients, and HeroUI state colors are mixed                         | Reuse the documented roles; review a palette consolidation separately, including light mode.                |
| Some pages double shell padding or force CTA rows                                          | Measure the combined layout and fix only the approved page/component scope.                                 |
| Catalog/history/confirmation pages use large spinners while local sections use skeletons   | Apply the state table incrementally; preserve mutation progress and recovery.                               |
| Custom gallery lightbox and hover-revealed controls                                        | Review focus, touch visibility, and reduced motion before treating it as a reusable modal pattern.          |
| `BookingForm` blocks repeat creates but lacks an explicit submit loading indicator         | Preserve the guard; add visible progress only in the approved form UI slice.                                |
| [Payment success page](app/payments/success/page.tsx) asserts success from the return page | Do not copy this as settlement verification. Track any correction as an explicit behavior/copy change.      |
| Dining looks up the selected day. Capacity uses the submitted instant's UTC day.           | Preserve lookup and submission values during picker changes. Review timezone policy separately.             |

## Review checklist and maintenance

- [ ] Name the target journey, reference components, and intended behavior change.
- [ ] Reuse existing primitives; record any justified exception instead of adding
      another global palette, UI kit, or generic abstraction.
- [ ] Review phone and desktop layouts in light and dark themes with long content,
      initial loading, refresh, empty, error, signed-out, and relevant pending states.
- [ ] Verify keyboard/touch operation, focus, date-popover fit, and no page overflow.
- [ ] For touched forms, verify preserved input, duplicate-submit blocking,
      uncertain-result recovery, payment wording, and account-switch behavior.
- [ ] Run the relevant component/interaction checks and root-guide gates; report
      the actual environment/results rather than treating static review as browser QA.
- [ ] Update this guide and its relative links when an approved shared pattern or
      source owner changes. Mark unresolved drift; do not silently declare it fixed.

Keep the guide specific to shipped components and agreed design intent. A local
exception must explain its user need and owner. Promote a pattern only after a
real second use establishes what should be shared; keep feature logic in its
domain flow. UI rollout remains a set of small, independently reviewable changes.
