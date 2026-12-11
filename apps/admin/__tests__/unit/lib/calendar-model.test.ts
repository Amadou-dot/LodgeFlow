import {
  buildCabinView,
  buildDiningView,
  buildExperienceView,
} from '@/lib/calendar-model';
import type { CalendarJson, CalendarStay } from '@/types/reservation-calendar';

const selectedDay = '2030-06-30';
const range = {
  start: selectedDay + 'T00:00:00.000Z',
  end: '2030-07-03T00:00:00.000Z',
};
const resourceId = 'a'.repeat(24);
const listing = { _id: resourceId, name: 'Cedar' };
const arrival: CalendarStay = {
  _id: 'b'.repeat(24),
  cabin: resourceId,
  customer: 'guest/1',
  checkInDate: range.start,
  checkOutDate: '2030-07-01T00:00:00.000Z',
  status: 'confirmed',
};
const departure: CalendarStay = {
  ...arrival,
  _id: 'c'.repeat(24),
  checkInDate: '2030-06-26T00:00:00.000Z',
  checkOutDate: range.start,
  status: 'checked-out',
};
const cabins: CalendarJson<'cabins'> = {
  ...range,
  resources: [{ ...listing, status: 'active' }],
  reservations: [arrival],
  boundaryDepartures: [departure],
};

test('turnover separates departure, arrival, native status and the occupied night', () => {
  const { roster, timeline } = buildCabinView({ data: cabins, selectedDay });
  expect(roster[0]).toMatchObject({
    occupancy: 'occupied',
    occupying: [{ bookingId: arrival._id }],
    ongoing: [],
    arrivals: [{ status: 'confirmed', guestHref: '/guests/guest%2F1' }],
    departures: [
      {
        status: 'checked-out',
        reservationHref: '/bookings/' + departure._id,
      },
    ],
  });
  expect(timeline[0].events.map(event => [event.column, event.event])).toEqual([
    [0, 'departure'],
    [0, 'arrival'],
    [1, 'departure'],
  ]);
  expect(timeline[0].bars).toMatchObject([
    { bookingId: arrival._id, startColumn: 0, endColumnExclusive: 1 },
  ]);
});

test('an intra-day checkout is a departure without occupying the UTC night', () => {
  const data = {
    ...cabins,
    reservations: [
      { ...departure, checkOutDate: selectedDay + 'T12:00:00.000Z' },
    ],
    boundaryDepartures: [],
  };
  const { roster, timeline } = buildCabinView({ data, selectedDay });
  expect(roster[0]).toMatchObject({
    occupancy: 'vacant',
    departures: [{ bookingId: departure._id }],
  });
  expect(timeline[0].bars).toEqual([]);
});

test('ongoing stays clip to both edges without extra events, independently of catalog status', () => {
  const data: CalendarJson<'cabins'> = {
    ...range,
    resources: [
      { ...listing, status: 'inactive' },
      { _id: 'd'.repeat(24), name: 'Pine', status: 'maintenance' },
      { _id: 'e'.repeat(24), name: 'Oak' },
    ],
    reservations: [
      { ...departure, checkOutDate: '2030-07-08T00:00:00.000Z', status: null },
    ],
    boundaryDepartures: [],
  };
  const { roster, timeline } = buildCabinView({ data, selectedDay });
  expect(roster).toMatchObject([
    {
      occupancy: 'occupied',
      ongoing: [{ status: null }],
      catalog: { state: 'disabled', reason: 'inactive' },
    },
    {
      occupancy: 'vacant',
      catalog: { state: 'disabled', reason: 'maintenance' },
    },
    { occupancy: 'vacant', catalog: { state: 'unknown' } },
  ]);
  expect(timeline[0]).toMatchObject({
    events: [],
    bars: [
      {
        startColumn: 0,
        endColumnExclusive: 3,
        continuesBefore: true,
        continuesAfter: true,
        checkInDay: '2030-06-26',
        checkOutDay: '2030-07-08',
      },
    ],
  });
});

test('adjacent bookings share a lane and overlapping nights get another lane', () => {
  const next = {
    ...arrival,
    _id: 'd'.repeat(24),
    checkInDate: arrival.checkOutDate,
    checkOutDate: range.end,
  };
  const overlap = {
    ...arrival,
    _id: 'e'.repeat(24),
    checkOutDate: '2030-07-02T00:00:00.000Z',
  };
  const data = { ...cabins, reservations: [next, overlap, arrival] };
  const { roster, timeline } = buildCabinView({
    data,
    selectedDay: '2030-07-01',
  });
  expect(roster[0]).toMatchObject({
    occupancy: 'conflict',
    departures: [{ bookingId: arrival._id }],
    occupying: [{ bookingId: overlap._id }, { bookingId: next._id }],
  });
  expect(timeline[0]).toMatchObject({
    conflictDays: [selectedDay, '2030-07-01'],
    bars: [
      { bookingId: arrival._id, lane: 0 },
      { bookingId: overlap._id, lane: 1 },
      { bookingId: next._id, lane: 0, continuesAfter: false },
    ],
  });
  expect(
    timeline[0].events
      .filter(event => event.column === 1)
      .map(event => event.event)
  ).toEqual(['departure', 'arrival']);
  expect(timeline[0].events.some(event => event.day === '2030-07-03')).toBe(
    false
  );
  expect(() => buildCabinView({ data, selectedDay: '2030-07-03' })).toThrow(
    /outside/
  );
});

test('orphaned stays stay reachable and invalid intervals get no bar', () => {
  const invalid = {
    ...arrival,
    _id: 'f'.repeat(24),
    checkOutDate: departure.checkInDate,
  };
  const data = { ...cabins, resources: [], reservations: [arrival, invalid] };
  const { timeline, issues } = buildCabinView({ data, selectedDay });
  expect(timeline[0]).toMatchObject({
    name: 'Removed listing',
    removed: true,
    bars: [{ reservationHref: '/bookings/' + arrival._id }],
  });
  expect(issues).toMatchObject([
    { code: 'invalid-stay', reservationId: invalid._id },
    { code: 'removed-listing', resourceId },
  ]);
});

const bucket = { resourceId, date: selectedDay };
test('dining keeps each observed seating separate, even when total use exceeds a seating limit', () => {
  const data: CalendarJson<'dining'> = {
    ...range,
    resources: [{ ...listing, isAvailable: false, maxPeople: 10 }],
    usage: [
      { _id: { ...bucket, time: '20:00' }, used: 3 },
      { _id: { ...bucket, time: '18:00' }, used: 10 },
    ],
  };
  const { roster, timeline } = buildDiningView({ data, selectedDay });
  expect(roster[0]).toMatchObject({
    catalog: { state: 'disabled' },
    capacityPerSeating: 10,
    seatsBooked: 13,
    seatings: [
      { label: '18:00', capacity: { used: 10, state: 'full', remaining: 0 } },
      {
        label: '20:00',
        capacity: { used: 3, state: 'available', remaining: 7 },
      },
    ],
    href:
      '/reservations?type=dining&from=2030-06-30&to=2030-07-01&resourceId=' +
      resourceId,
  });
  expect(timeline[0].cells[0].seatings).toEqual(roster[0].seatings);
  expect(timeline[0].cells[1]).toMatchObject({ seatings: [], seatsBooked: 0 });
});

test('uncapped seating tolerates missing or blank labels without collapsing distinct buckets', () => {
  const data: CalendarJson<'dining'> = {
    ...range,
    resources: [listing],
    usage: [
      { _id: bucket, used: 2 },
      { _id: { ...bucket, time: null }, used: 3 },
      { _id: { ...bucket, time: '' }, used: 4 },
      { _id: { ...bucket, time: ' ' }, used: 5 },
    ],
  };
  const { roster } = buildDiningView({ data, selectedDay });
  const { seatings } = roster[0];
  expect(new Set(seatings.map(seating => seating.key)).size).toBe(4);
  for (const seating of seatings) {
    expect(seating.label).toBe('Unspecified time');
    expect(seating.capacity.state).toBe('uncapped');
  }
});

test('experience use is per day with uncapped, empty and removed resources kept distinct', () => {
  const secondId = 'e'.repeat(24);
  const data: CalendarJson<'experiences'> = {
    ...range,
    resources: [
      { ...listing, maxParticipants: 4 },
      { _id: secondId, name: 'Hike' },
    ],
    usage: [
      { _id: bucket, used: 5 },
      { _id: { ...bucket, resourceId: secondId }, used: 10 },
      { _id: { ...bucket, resourceId: 'f'.repeat(24) }, used: 2 },
    ],
  };
  const { roster, timeline } = buildExperienceView({ data, selectedDay });
  expect(roster).toMatchObject([
    {
      catalog: { state: 'unknown' },
      capacity: { state: 'overbooked', overBy: 1 },
      href:
        '/reservations?type=experience&from=2030-06-30&to=2030-07-01&resourceId=' +
        resourceId,
    },
    { capacity: { state: 'uncapped', used: 10 } },
    { removed: true, capacity: { state: 'unknown', used: 2 } },
  ]);
  expect(timeline[0].cells[0].capacity).toEqual(roster[0].capacity);
  expect(timeline[0].cells[1].capacity).toMatchObject({
    state: 'empty',
    remaining: 4,
  });
});

test('clips correctly across a signed ISO year boundary', () => {
  const data = {
    ...cabins,
    start: '9999-12-31T00:00:00.000Z',
    end: '+010000-01-02T00:00:00.000Z',
    boundaryDepartures: [],
    reservations: [{ ...arrival, checkOutDate: '+010000-01-01T12:00:00.000Z' }],
  };
  const { days, roster, timeline } = buildCabinView({
    data,
    selectedDay: '+010000-01-01',
  });
  expect(days).toEqual(['9999-12-31', '+010000-01-01']);
  expect(roster[0]).toMatchObject({
    occupancy: 'vacant',
    departures: [{ bookingId: arrival._id }],
  });
  expect(timeline[0].bars).toMatchObject([
    { startColumn: 0, endColumnExclusive: 1 },
  ]);
});

test.each([
  { limit: 0, used: 0, state: 'full', remaining: 0 },
  { limit: 1.5, used: 1, state: 'available', remaining: 0.5 },
  { limit: -1, used: 0, state: 'invalid', remaining: null },
])(
  'keeps a legacy limit of $limit distinct from uncapped',
  ({ limit, used, state, remaining }) => {
    const data = {
      ...range,
      resources: [{ ...listing, maxParticipants: limit }],
      usage: [{ _id: bucket, used }],
    };
    const { roster } = buildExperienceView({ data, selectedDay });
    expect(roster[0].capacity).toMatchObject({ limit, used, state, remaining });
  }
);
