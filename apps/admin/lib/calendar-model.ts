import { reservationHref } from '@/lib/reservation-options';
import type {
  CalendarJson,
  CalendarKind,
  CalendarResource,
  CalendarStay,
  CalendarUsage,
} from '@/types/reservation-calendar';

const DAY = 86_400_000;

type Selection<K extends CalendarKind> = {
  data: CalendarJson<K>;
  selectedDay: string;
};

export type CatalogState = {
  state: 'enabled' | 'disabled' | 'unknown';
  reason: string | null;
};

export type ResourceIdentity = {
  resourceId: string;
  name: string;
  removed: boolean;
  catalog: CatalogState;
};

export type DataIssue = {
  code: 'removed-listing' | 'invalid-stay';
  resourceId: string;
  reservationId: string | null;
};

export type StayIdentity = {
  bookingId: string;
  reservationHref: string;
  customerId: string;
  guestHref: string;
  checkInDate: string;
  checkOutDate: string;
  checkInDay: string;
  checkOutDay: string;
  status: NonNullable<CalendarStay['status']> | null;
};

export type StayEvent = StayIdentity & {
  event: 'arrival' | 'departure';
  day: string;
  column: number;
};

export type StayBar = StayIdentity & {
  startColumn: number;
  endColumnExclusive: number;
  lane: number;
  continuesBefore: boolean;
  continuesAfter: boolean;
};

export type CabinRosterRow = ResourceIdentity & {
  kind: 'cabin';
  day: string;
  occupancy: 'vacant' | 'occupied' | 'conflict';
  occupying: StayIdentity[];
  arrivals: StayIdentity[];
  departures: StayIdentity[];
  ongoing: StayIdentity[];
};

export type CabinTimelineRow = ResourceIdentity & {
  kind: 'cabin';
  bars: StayBar[];
  events: StayEvent[];
  conflictDays: string[];
};

// The response reader validates canonical ISO timestamps, including extended years.
function utcDay(timestamp: string) {
  return timestamp.split('T')[0];
}

// Break ties by the raw API value so lanes and seating order don't vary by locale.
function compareText({ left, right }: { left: string; right: string }) {
  return left < right ? -1 : left > right ? 1 : 0;
}

export function calendarDays({ start, end }: { start: string; end: string }) {
  const first = Date.parse(start);
  const last = Date.parse(end);
  if (first % DAY || last % DAY || last - first > 180 * DAY)
    throw new Error('Expected normalized UTC calendar window');
  const days: string[] = [];
  for (let time = first; time < last; time += DAY)
    days.push(utcDay(new Date(time).toISOString()));
  return days;
}

function calendarWindow({
  data: { start, end },
  selectedDay,
}: Selection<CalendarKind>) {
  const days = calendarDays({ start, end });
  if (!days.includes(selectedDay))
    throw new Error('Selected day is outside the loaded calendar window');
  return { window: { start, end }, days, selectedDay };
}

// Always include the catalog. Keep historical activity reachable after a listing is removed.
function listings({
  resources,
  referenced,
  catalog,
  issues,
}: {
  resources: CalendarResource[];
  referenced: Iterable<string>;
  catalog: (item: CalendarResource) => CatalogState;
  issues: DataIssue[];
}) {
  const missing = new Set(referenced);
  const rows: ResourceIdentity[] = resources.map(resource => {
    missing.delete(resource._id);
    return {
      resourceId: resource._id,
      name: resource.name,
      removed: false,
      catalog: catalog(resource),
    };
  });
  for (const resourceId of Array.from(missing).sort()) {
    issues.push({ code: 'removed-listing', resourceId, reservationId: null });
    rows.push({
      resourceId,
      name: 'Removed listing',
      removed: true,
      catalog: { state: 'disabled', reason: 'Removed listing' },
    });
  }
  return rows;
}

function cabinCatalog({ status }: CalendarResource): CatalogState {
  if (status === 'active') return { state: 'enabled', reason: null };
  if (status === 'maintenance' || status === 'inactive')
    return { state: 'disabled', reason: status };
  return { state: 'unknown', reason: 'Missing listing status' };
}

function indexStays({
  data,
  issues,
}: {
  data: CalendarJson<'cabins'>;
  issues: DataIssue[];
}) {
  const byCabin = new Map<string, StayIdentity[]>();
  const stays = [...data.reservations, ...data.boundaryDepartures];
  stays.sort(
    (a, b) =>
      Date.parse(a.checkInDate) - Date.parse(b.checkInDate) ||
      compareText({ left: a._id, right: b._id })
  );
  for (const stay of stays) {
    if (Date.parse(stay.checkOutDate) <= Date.parse(stay.checkInDate)) {
      issues.push({
        code: 'invalid-stay',
        resourceId: stay.cabin,
        reservationId: stay._id,
      });
      continue;
    }
    const group = byCabin.get(stay.cabin) ?? [];
    group.push({
      bookingId: stay._id,
      reservationHref: reservationHref('cabin', stay._id),
      customerId: stay.customer,
      guestHref: '/guests/' + encodeURIComponent(stay.customer),
      checkInDate: stay.checkInDate,
      checkOutDate: stay.checkOutDate,
      checkInDay: utcDay(stay.checkInDate),
      checkOutDay: utcDay(stay.checkOutDate),
      status: stay.status ?? null,
    });
    byCabin.set(stay.cabin, group);
  }
  return byCabin;
}

function cabinRows({
  resource,
  stays,
  days,
  selectedDay,
}: {
  resource: ResourceIdentity;
  stays: StayIdentity[];
  days: string[];
  selectedDay: string;
}) {
  const first = Date.parse(days[0]);
  const selected = days.indexOf(selectedDay);
  const laneEnds: number[] = [];
  const counts = days.map(() => 0);
  const roster: CabinRosterRow = {
    ...resource,
    kind: 'cabin',
    day: selectedDay,
    occupancy: 'vacant',
    arrivals: [],
    departures: [],
    ongoing: [],
    occupying: [],
  };
  const events: StayEvent[] = [];
  const bars: StayBar[] = [];
  for (const stay of stays) {
    // Use UTC days for occupancy even for legacy checkouts after midnight.
    const arrival = (Date.parse(stay.checkInDay) - first) / DAY;
    const departure = (Date.parse(stay.checkOutDay) - first) / DAY;
    if (arrival === selected) roster.arrivals.push(stay);
    if (departure === selected) roster.departures.push(stay);
    if (arrival <= selected && selected < departure) {
      roster.occupying.push(stay);
      if (arrival < selected) roster.ongoing.push(stay);
    }
    if (days[arrival])
      events.push({
        ...stay,
        event: 'arrival',
        day: stay.checkInDay,
        column: arrival,
      });
    if (days[departure])
      events.push({
        ...stay,
        event: 'departure',
        day: stay.checkOutDay,
        column: departure,
      });

    const startColumn = Math.max(0, arrival);
    const endColumnExclusive = Math.min(days.length, departure);
    if (startColumn >= endColumnExclusive) continue;

    // Adjacent stays reuse a lane. A real overlap always gets its own visible bar.
    const free = laneEnds.findIndex(end => end <= startColumn);
    const lane = free === -1 ? laneEnds.length : free;
    laneEnds[lane] = endColumnExclusive;
    for (let column = startColumn; column < endColumnExclusive; column++)
      counts[column]++;
    bars.push({
      ...stay,
      startColumn,
      endColumnExclusive,
      lane,
      continuesBefore: arrival < 0,
      continuesAfter: departure > days.length,
    });
  }
  if (roster.occupying.length)
    roster.occupancy = roster.occupying.length > 1 ? 'conflict' : 'occupied';
  events.sort(
    (a, b) =>
      a.column - b.column ||
      (a.event === b.event
        ? compareText({ left: a.bookingId, right: b.bookingId })
        : a.event === 'departure'
          ? -1
          : 1)
  );
  const timeline: CabinTimelineRow = {
    ...resource,
    kind: 'cabin',
    bars,
    events,
    conflictDays: days.filter((_, column) => counts[column] > 1),
  };
  return { roster, timeline };
}

export function buildCabinView(input: Selection<'cabins'>) {
  const range = calendarWindow(input);
  const issues: DataIssue[] = [];
  const byCabin = indexStays({ data: input.data, issues });
  const rows = listings({
    resources: input.data.resources,
    referenced: byCabin.keys(),
    catalog: cabinCatalog,
    issues,
  }).map(resource =>
    cabinRows({
      resource,
      stays: byCabin.get(resource.resourceId) ?? [],
      days: range.days,
      selectedDay: range.selectedDay,
    })
  );
  return {
    ...range,
    kind: 'cabins' as const,
    issues,
    roster: rows.map(row => row.roster),
    timeline: rows.map(row => row.timeline),
  };
}

export type CapacitySummary = {
  used: number;
  limit: number | null;
  remaining: number | null;
  overBy: number | null;
  state:
    | 'uncapped'
    | 'unknown'
    | 'empty'
    | 'available'
    | 'full'
    | 'overbooked'
    | 'invalid';
};

export type DiningCell = {
  day: string;
  href: string;
  seatsBooked: number;
  capacityPerSeating: number | null;
  capacitySource: 'configured' | 'uncapped' | 'unknown';
  seatings: {
    key: string;
    time: string | null;
    label: string;
    capacity: CapacitySummary;
  }[];
};

export type ExperienceCell = {
  day: string;
  href: string;
  capacity: CapacitySummary;
};

function summarizeCapacity({
  used,
  limit,
  removed,
}: {
  used: number;
  limit: number | null;
  removed: boolean;
}): CapacitySummary {
  const base = { used, limit, remaining: null, overBy: null };
  if (removed) return { ...base, state: 'unknown' };
  if (used < 0 || !Number.isFinite(used) || (limit != null && limit < 0))
    return { ...base, state: 'invalid' };
  if (limit == null) return { ...base, state: 'uncapped' };
  return {
    used,
    limit,
    remaining: Math.max(0, limit - used),
    overBy: Math.max(0, used - limit),
    state:
      used > limit
        ? 'overbooked'
        : used === limit
          ? 'full'
          : used === 0
            ? 'empty'
            : 'available',
  };
}

type CellInput = {
  day: string;
  href: string;
  resourceId: string;
  rows: CalendarUsage[];
  listing: CalendarResource | undefined;
};

function diningCell({
  day,
  href,
  resourceId,
  rows,
  listing,
}: CellInput): DiningCell {
  const limit = listing?.maxPeople ?? null;
  const seatings = rows.map(({ _id: { time }, used }) => ({
    // The producer can return distinct missing, null, empty and whitespace buckets.
    key: JSON.stringify([
      resourceId,
      day,
      time === undefined
        ? ['missing']
        : time === null
          ? ['null']
          : ['time', time],
    ]),
    time: time ?? null,
    label: time?.trim() || 'Unspecified time',
    capacity: summarizeCapacity({ used, limit, removed: !listing }),
  }));
  seatings.sort(
    (a, b) =>
      compareText({ left: a.time ?? '', right: b.time ?? '' }) ||
      compareText({ left: a.key, right: b.key })
  );
  return {
    day,
    href,
    seatsBooked: rows.reduce((sum, row) => sum + row.used, 0),
    capacityPerSeating: limit,
    capacitySource: !listing
      ? 'unknown'
      : limit == null
        ? 'uncapped'
        : 'configured',
    seatings,
  };
}

function experienceCell({
  day,
  href,
  rows,
  listing,
}: CellInput): ExperienceCell {
  return {
    day,
    href,
    capacity: summarizeCapacity({
      used: rows.reduce((sum, row) => sum + row.used, 0),
      limit: listing?.maxParticipants ?? null,
      removed: !listing,
    }),
  };
}

function capacityRows<
  K extends 'dining' | 'experience',
  C extends DiningCell | ExperienceCell,
>({
  input,
  kind,
  catalog,
  cell,
}: {
  input: Selection<'dining' | 'experiences'>;
  kind: K;
  catalog: (resource: CalendarResource) => CatalogState;
  cell: (input: CellInput) => C;
}) {
  const range = calendarWindow(input);
  const selected = range.days.indexOf(input.selectedDay);
  const { resources, usage } = input.data;
  const issues: DataIssue[] = [];
  const metadata = new Map(resources.map(resource => [resource._id, resource]));
  const indexed = new Map<string, CalendarUsage[]>();
  for (const row of usage) {
    const key = row._id.resourceId + '/' + row._id.date;
    const bucket = indexed.get(key) ?? [];
    bucket.push(row);
    indexed.set(key, bucket);
  }
  const listingsWithUsage = listings({
    resources,
    catalog,
    issues,
    referenced: usage.map(row => row._id.resourceId),
  });
  const timeline = listingsWithUsage.map(resource => {
    const { resourceId } = resource;
    const cells = range.days.map((day, column) => {
      const params = new URLSearchParams({
        type: kind,
        from: day,
        to: range.days[column + 1] ?? utcDay(range.window.end),
        resourceId,
      });
      return cell({
        day,
        href: '/reservations?' + params,
        resourceId,
        rows: indexed.get(resourceId + '/' + day) ?? [],
        listing: metadata.get(resourceId),
      });
    });
    return { ...resource, kind, cells };
  });
  const roster = timeline.map(({ cells, ...resource }) => ({
    ...resource,
    ...cells[selected],
  }));
  return { ...range, issues, roster, timeline };
}

export function buildDiningView(input: Selection<'dining'>) {
  const rows = capacityRows({
    input,
    kind: 'dining',
    cell: diningCell,
    catalog: ({ isAvailable }) =>
      isAvailable === false
        ? { state: 'disabled', reason: 'Unavailable for new bookings' }
        : isAvailable === true
          ? { state: 'enabled', reason: null }
          : { state: 'unknown', reason: 'Missing availability flag' },
  });
  return { kind: 'dining' as const, ...rows };
}

export function buildExperienceView(input: Selection<'experiences'>) {
  const rows = capacityRows({
    input,
    kind: 'experience',
    cell: experienceCell,
    catalog: () => ({
      state: 'unknown',
      reason: 'Calendar does not expose schedule availability',
    }),
  });
  return { kind: 'experiences' as const, ...rows };
}

type DiningView = ReturnType<typeof buildDiningView>;
type ExperienceView = ReturnType<typeof buildExperienceView>;
export type DiningRosterRow = DiningView['roster'][number];
export type ExperienceRosterRow = ExperienceView['roster'][number];
export type DiningTimelineRow = DiningView['timeline'][number];
export type ExperienceTimelineRow = ExperienceView['timeline'][number];
export type CalendarView =
  ReturnType<typeof buildCabinView> | DiningView | ExperienceView;
export type RosterRow = CalendarView['roster'][number];
export type TimelineRow = CalendarView['timeline'][number];
