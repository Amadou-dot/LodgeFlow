import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import type { OperationsSelect } from '@/components/OperationsPage';
import type { StaffMemberJson } from '@/types/staff-audit';
import type { ReservationInboxJson } from '@/types/reservation-calendar';
import CalendarPage from '@/app/(dashboard)/calendar/page';
import ReservationsPage from '@/app/(dashboard)/reservations/page';
import AuditPage from '@/app/(dashboard)/audit/page';
import StaffPage from '@/app/(dashboard)/staff/page';
import type { AppSettings } from '@/types';
import { legacyCurrencySettings } from '../setup/settings-fixture';
let mockSearch = '';
jest.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(mockSearch),
}));
jest.mock('@/components/AuthGuard', () => ({
  useStaffAccess: () => ({ userId: 'self' }),
}));
let mockSettings: AppSettings | undefined;
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ data: mockSettings }),
}));
jest.mock('@/components/OperationsPage', () => {
  const actual = jest.requireActual<
    typeof import('@/components/OperationsPage')
  >('@/components/OperationsPage');
  return {
    ...actual,
    OperationsSelect: ({
      label,
      value,
      onChange,
      options,
      isDisabled,
    }: ComponentProps<typeof OperationsSelect>) => (
      <label>
        {label}
        <select
          value={value}
          disabled={isDisabled}
          onChange={event => onChange(event.target.value)}
        >
          {options.map(option => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
    ),
  };
});
const fetchMock = jest.fn();
const originalFetch = global.fetch;
const staff: StaffMemberJson[] = [
  { userId: 'self', name: 'You', role: 'admin' },
  { userId: 'other', name: 'Avery', role: 'front_desk' },
];
const inbox: ReservationInboxJson = {
  page: 1,
  limit: 25,
  total: 1,
  rows: [
    {
      _id: '507f1f77bcf86cd799439011',
      type: 'dining',
      date: '2040-01-01T00:00:00.000Z',
      endDate: null,
      time: '18:00',
      partySize: 2,
      resourceId: '507f1f77bcf86cd799439012',
      resourceName: 'Supper',
      customer: 'customer',
      customerName: 'Avery',
      status: 'confirmed',
      lifecycle: 'confirmed',
      totalPrice: 10,
      isPaid: false,
      createdAt: '2040-01-01T00:00:00.000Z',
    },
  ],
};
function ok(data: unknown) {
  return { ok: true, json: async () => ({ success: true, data }) };
}
beforeEach(() => {
  mockSearch = '';
  mockSettings = undefined;
  fetchMock.mockReset();
  global.fetch = fetchMock;
});
afterEach(() => {
  global.fetch = originalFetch;
  jest.useRealTimers();
});
test('staff initial load failure is retryable and clears errors while preserving own access restriction', async () => {
  fetchMock
    .mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValueOnce(ok(staff));
  render(<StaffPage />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Offline');
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await screen.findByText('Avery');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByLabelText('Access for You')).toBeDisabled();
  expect(screen.getByLabelText('Access for Avery')).toHaveValue('front_desk');
});
test('staff save failure keeps loaded rows; successful retry posts same role and refreshes', async () => {
  fetchMock
    .mockResolvedValueOnce(ok(staff))
    .mockResolvedValueOnce({
      ok: false,
      json: async () => ({ error: 'Access denied' }),
    })
    .mockResolvedValueOnce(ok({ userId: 'other', role: 'manager' }))
    .mockResolvedValueOnce(ok([{ ...staff[1], role: 'manager' }]));
  render(<StaffPage />);
  await screen.findByText('Avery');
  fireEvent.change(screen.getByLabelText('Access for Avery'), {
    target: { value: 'manager' },
  });
  expect(await screen.findByRole('alert')).toHaveTextContent('Access denied');
  expect(screen.getByText('Avery')).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledTimes(2);
  fireEvent.change(screen.getByLabelText('Access for Avery'), {
    target: { value: 'manager' },
  });
  await waitFor(() =>
    expect(screen.getByLabelText('Access for Avery')).toHaveValue('manager')
  );
  expect(fetchMock.mock.calls[1]).toEqual([
    '/api/staff',
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: 'other', role: 'manager' }),
    },
  ]);
  expect(fetchMock).toHaveBeenCalledTimes(4);
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
test('staff rejects an invalid role before showing roster rows', async () => {
  fetchMock.mockResolvedValueOnce(ok([{ ...staff[1], role: 'owner' }]));
  render(<StaffPage />);
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Unable to load staff'
  );
  expect(screen.queryByText('Avery')).not.toBeInTheDocument();
});

test.each([
  ['a missing acknowledgement', null],
  ['a different target', { userId: 'self', role: null }],
  ['a different role', { userId: 'other', role: 'manager' }],
])(
  'staff does not refresh on %s and can retry a revocation',
  async (_label, acknowledgement) => {
    const revoked = { ...staff[1], role: null };
    fetchMock
      .mockResolvedValueOnce(ok(staff))
      .mockResolvedValueOnce(ok(acknowledgement))
      .mockResolvedValueOnce(ok({ userId: 'other', role: null }))
      .mockResolvedValueOnce(ok([revoked]));
    render(<StaffPage />);
    const select = await screen.findByLabelText('Access for Avery');
    fireEvent.change(select, { target: { value: '' } });
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Unable to update access'
    );
    expect(select).toHaveValue('front_desk');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    fireEvent.change(select, { target: { value: '' } });
    await waitFor(() => expect(select).toHaveValue(''));
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  }
);

const auditEvent = {
  _id: '507f1f77bcf86cd799439011',
  organizationId: 'org_lodgeflow',
  actor: 'user_admin',
  actorRole: 'admin',
  action: 'staff.role_change',
  resourceType: 'staff',
  resourceId: 'user_guest',
  before: { role: null },
  after: { role: 'manager' },
  createdAt: '2030-01-01T00:00:00.000Z',
};
const auditHistory = {
  events: [auditEvent],
  total: 1,
  page: 1,
  limit: 25,
  actions: ['staff.role_change'],
};

test.each([
  ['an invalid event', { events: [{ ...auditEvent, actorRole: 'owner' }] }],
  ['an invalid total', { total: '1' }],
  ['an unknown action option', { actions: ['unknown'] }],
])('audit rejects %s before showing history', async (_label, fields) => {
  fetchMock.mockResolvedValueOnce(ok({ ...auditHistory, ...fields }));
  render(<AuditPage />);
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Unable to load history'
  );
  expect(screen.queryByText('1 events')).not.toBeInTheDocument();
});

test('audit ignores late history after changing filters', async () => {
  let finish: (value: ReturnType<typeof ok>) => void = () => {
    throw new Error('not started');
  };
  fetchMock
    .mockImplementationOnce(
      () =>
        new Promise(resolve => {
          finish = resolve;
        })
    )
    .mockResolvedValueOnce(ok(auditHistory));
  render(<AuditPage />);
  fireEvent.change(screen.getByLabelText('Through'), {
    target: { value: '2030-01-01' },
  });
  await screen.findByText('user_admin (admin) · staff: user_guest');
  expect(fetchMock).toHaveBeenNthCalledWith(
    2,
    '/api/audit?page=1&limit=25&to=2030-01-01T23%3A59%3A59.999Z',
    { cache: 'no-store', signal: expect.any(AbortSignal) }
  );
  expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(true);
  await act(async () => finish(ok({ ...auditHistory, total: 0, events: [] })));
  expect(screen.getByText('1 events')).toBeInTheDocument();
  expect(screen.queryByText('0 events')).not.toBeInTheDocument();
});

test('inbox retry keeps page/limit filters and clears a failed load', async () => {
  fetchMock
    .mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValueOnce(ok(inbox));
  render(<ReservationsPage />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Offline');
  const url = String(fetchMock.mock.calls[0][0]);
  expect(url).toContain('page=1&limit=25&from=');
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(
    await screen.findByRole('grid', { name: 'Reservations' })
  ).toHaveTextContent('Supper');
  expect(String(fetchMock.mock.calls[1][0])).toBe(url);
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
test.each([
  [legacyCurrencySettings.currency, 10, '10 A1!'],
  [legacyCurrencySettings.currency, -12.075, '-12.075 A1!'],
  ['JPY', 10, '¥10'],
  [null, 10, '$10.00'],
  [null, -12.075, '-$12.08'],
])(
  'inbox renders a reservation in Settings currency %s with total %s',
  async (currency, totalPrice, displayed) => {
    mockSettings = { ...legacyCurrencySettings, currency };
    fetchMock.mockResolvedValueOnce(
      ok({ ...inbox, rows: [{ ...inbox.rows[0], totalPrice }] })
    );
    render(<ReservationsPage />);

    for (const record of [
      await screen.findByRole('article'),
      screen.getByRole('grid', { name: 'Reservations' }),
    ]) {
      expect(record).toHaveTextContent(displayed);
      expect(record).toHaveTextContent('Not fully paid');
    }
  }
);

test('inbox keeps other rows visible when a stored amount cannot be formatted', async () => {
  fetchMock.mockResolvedValueOnce(
    ok({
      ...inbox,
      total: 2,
      rows: [
        { ...inbox.rows[0], totalPrice: Number.MAX_SAFE_INTEGER },
        {
          ...inbox.rows[0],
          _id: '507f1f77bcf86cd799439016',
          resourceName: 'Breakfast',
        },
      ],
    })
  );
  render(<ReservationsPage />);

  const table = within(
    await screen.findByRole('grid', { name: 'Reservations' })
  );
  const supper = table.getByRole('link', { name: 'Supper' }).closest('tr');
  expect(supper).toHaveTextContent('Amount unavailable');
  expect(supper).toHaveTextContent('Not fully paid');
  expect(
    table.getByRole('link', { name: 'Breakfast' }).closest('tr')
  ).toHaveTextContent('$10.00');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
test('changing inbox filters aborts and ignores a late response for the previous filters', async () => {
  let finish: (value: ReturnType<typeof ok>) => void = () => {
    throw new Error('not started');
  };
  fetchMock
    .mockImplementationOnce(
      () =>
        new Promise(resolve => {
          finish = resolve;
        })
    )
    .mockResolvedValueOnce(
      ok({
        ...inbox,
        rows: [
          {
            ...inbox.rows[0],
            type: 'experience',
            time: null,
            resourceName: 'Current listing',
          },
        ],
      })
    );
  render(<ReservationsPage />);
  fireEvent.click(screen.getByRole('button', { name: 'Experiences' }));
  const table = await screen.findByRole('grid', { name: 'Reservations' });
  expect(table).toHaveTextContent('Current listing');
  expect(String(fetchMock.mock.calls[1][0])).toContain('type=experience');
  expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(true);
  await act(async () => {
    finish(ok(inbox));
  });
  expect(screen.queryByText('Supper')).not.toBeInTheDocument();
  expect(table).toHaveTextContent('Current listing');
});

test.each([
  ['invalid pagination', { page: '1' }],
  [
    'a status from another reservation type',
    { rows: [{ ...inbox.rows[0], status: 'checked-in', lifecycle: 'active' }] },
  ],
  [
    'an invalid lifecycle',
    { rows: [{ ...inbox.rows[0], lifecycle: 'active' }] },
  ],
])('inbox rejects %s before rendering rows', async (_case, fields) => {
  fetchMock.mockResolvedValueOnce(ok({ ...inbox, ...fields }));
  render(<ReservationsPage />);

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Unable to load reservations'
  );
  expect(screen.queryByText('Supper')).not.toBeInTheDocument();
});

test('inbox retries a malformed envelope and accepts an empty page', async () => {
  fetchMock
    .mockResolvedValueOnce({ ok: true, json: async () => ({ data: inbox }) })
    .mockResolvedValueOnce(ok({ ...inbox, rows: [], total: 0 }));
  render(<ReservationsPage />);

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Unable to load reservations'
  );
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(
    await screen.findByRole('heading', { name: 'No matching reservations' })
  ).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('each card and table row has independent guest and reservation destinations and factual status and payment labels', async () => {
  const dining = inbox.rows[0];
  const cabin = {
    ...dining,
    type: 'cabin',
    _id: '507f1f77bcf86cd799439020',
    status: 'cancelled',
    lifecycle: 'cancelled',
    time: null,
    endDate: '2040-01-04T00:00:00.000Z',
    resourceName: 'The Lookout at Whispering Pines',
    customerName: 'Alexandra Montgomery-Hawthorne',
    customer: 'guest/one',
  } as const;
  const experience = {
    ...dining,
    type: 'experience',
    _id: '507f1f77bcf86cd799439021',
    status: null,
    lifecycle: null,
    totalPrice: 0,
    isPaid: null,
    resourceName: '',
    customerName: '',
    time: null,
  } as const;
  const rows = [cabin, { ...dining, isPaid: true }, experience];
  fetchMock.mockResolvedValue(ok({ ...inbox, rows, total: rows.length }));
  render(<ReservationsPage />);
  const table = within(
    await screen.findByRole('grid', { name: 'Reservations' })
  );
  const tableRows = table.getAllByRole('row').slice(1);
  const cards = screen.getAllByRole('article');
  const expected = [
    {
      listing: cabin.resourceName,
      name: cabin.customerName,
      detail: '/bookings/' + cabin._id,
      guest: '/guests/guest%2Fone',
      fields: [
        'Jan 1, 2040',
        'Jan 4, 2040',
        'Cancelled',
        'Not marked paid',
        '$10.00',
      ],
    },
    {
      listing: dining.resourceName,
      name: dining.customerName,
      detail: '/reservations/dining/' + dining._id,
      guest: '/guests/customer',
      fields: ['18:00', 'Confirmed', 'Paid', '$10.00'],
    },
    {
      listing: 'Listing name unavailable',
      name: 'Unavailable guest',
      detail: '/reservations/experience/' + experience._id,
      guest: '/guests/customer',
      fields: [
        'Time unavailable',
        'Status unavailable',
        'Payment unknown',
        '$0.00',
      ],
    },
  ];
  expect(cards).toHaveLength(rows.length);
  expect(tableRows).toHaveLength(rows.length);
  expected.forEach(({ listing, name, detail, guest, fields }, index) => {
    for (const record of [tableRows[index], cards[index]]) {
      expect(within(record).getAllByRole('link')).toHaveLength(2);
      expect(
        within(record).getByRole('link', { name: listing })
      ).toHaveAttribute('href', detail);
      expect(within(record).getByRole('link', { name })).toHaveAttribute(
        'href',
        guest
      );
      expect(record.querySelector('a a, button a, a button')).toBeNull();
      for (const field of fields) expect(record).toHaveTextContent(field);
    }
  });
});

test('desktop staff can move between rows and their independent links with arrow keys', async () => {
  const user = userEvent.setup();
  const breakfast = {
    ...inbox.rows[0],
    _id: '507f1f77bcf86cd799439020',
    resourceName: 'Breakfast',
    customerName: 'Morgan',
  };
  fetchMock.mockResolvedValue(
    ok({ ...inbox, rows: [...inbox.rows, breakfast], total: 2 })
  );
  render(<ReservationsPage />);

  const grid = await screen.findByRole('grid', { name: 'Reservations' });
  const [, supperRow, breakfastRow] = within(grid).getAllByRole('row');
  act(() => supperRow.focus());
  await user.keyboard('{ArrowDown}');
  expect(breakfastRow).toHaveFocus();
  await user.keyboard('{ArrowRight}{ArrowRight}');
  expect(
    within(breakfastRow).getByRole('link', { name: 'Breakfast' })
  ).toHaveFocus();
  await user.keyboard('{ArrowRight}');
  expect(
    within(breakfastRow).getByRole('link', { name: 'Morgan' })
  ).toHaveFocus();
  await user.tab();
  const pagination = screen.getByRole('navigation', { name: /pagination/i });
  expect(pagination.contains(document.activeElement)).toBe(true);
});

test('clearing independent historical bounds and changing type reset pagination and preserve the other filters', async () => {
  mockSearch =
    'type=dining&resourceId=' +
    inbox.rows[0].resourceId +
    '&from=2020-03-08&to=2020-03-10';
  fetchMock.mockImplementation(async (url: string) =>
    ok({
      ...inbox,
      total: 51,
      page: Number(new URL(url, 'https://admin.test').searchParams.get('page')),
    })
  );
  render(<ReservationsPage />);
  const lastQuery = () =>
    new URL(String(fetchMock.mock.lastCall?.[0]), 'https://admin.test')
      .searchParams;
  async function nextPage() {
    fireEvent.click(await screen.findByRole('button', { name: /next page/i }));
    await waitFor(() => expect(lastQuery().get('page')).toBe('2'));
  }
  await nextPage();
  expect(lastQuery().get('from')).toBe('2020-03-08');
  expect(lastQuery().get('to')).toBe('2020-03-10');
  fireEvent.click(screen.getByRole('button', { name: 'Clear From date' }));
  await waitFor(() => expect(lastQuery().has('from')).toBe(false));
  expect(lastQuery().get('page')).toBe('1');
  expect(lastQuery().get('to')).toBe('2020-03-10');
  expect(lastQuery().get('resourceId')).toBe(inbox.rows[0].resourceId);
  await nextPage();
  fireEvent.click(screen.getByRole('button', { name: 'Experiences' }));
  await waitFor(() => expect(lastQuery().get('type')).toBe('experience'));
  expect(lastQuery().get('page')).toBe('1');
  fireEvent.click(screen.getByRole('button', { name: 'Clear Before date' }));
  await waitFor(() => expect(lastQuery().has('to')).toBe(false));
  fireEvent.click(
    screen.getByRole('button', { name: 'Clear selected listing filter' })
  );
  await waitFor(() => expect(lastQuery().has('resourceId')).toBe(false));
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  await waitFor(() => expect(lastQuery().toString()).toBe('page=1&limit=25'));
});

test('refresh retains current records and filtering hides them until the new query resolves', async () => {
  let finish!: (response: ReturnType<typeof ok>) => void;
  const pending = () =>
    new Promise(resolve => {
      finish = resolve;
    });
  fetchMock
    .mockResolvedValueOnce(ok(inbox))
    .mockImplementationOnce(pending)
    .mockImplementationOnce(pending);
  render(<ReservationsPage />);
  const region = screen.getByRole('region', { name: 'Reservation results' });
  expect(region).toHaveAttribute('aria-busy', 'true');
  expect(screen.getByRole('status')).toHaveTextContent('Loading reservations');
  await screen.findByRole('grid', { name: 'Reservations' });
  fireEvent.click(screen.getByRole('button', { name: 'Refresh reservations' }));
  expect(region).toHaveAttribute('aria-busy', 'true');
  expect(region).toHaveTextContent('Supper');
  await act(async () => finish(ok(inbox)));
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(region).not.toHaveTextContent('Supper');
  await act(async () => finish(ok({ ...inbox, rows: [], total: 0 })));
  expect(
    await screen.findByRole('heading', { name: 'No reservations yet' })
  ).toBeInTheDocument();
});

test('retrying a rejected refresh keeps prior reservations hidden until a successful read', async () => {
  let finish!: (response: ReturnType<typeof ok>) => void;
  fetchMock
    .mockResolvedValueOnce(ok(inbox))
    .mockResolvedValueOnce({
      ok: false,
      status: 403,
      json: async () => ({ error: 'Access denied' }),
    })
    .mockImplementationOnce(
      () =>
        new Promise(resolve => {
          finish = resolve;
        })
    );
  render(<ReservationsPage />);
  await screen.findByRole('grid', { name: 'Reservations' });
  fireEvent.click(screen.getByRole('button', { name: 'Refresh reservations' }));
  await screen.findByRole('alert');
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(screen.queryByText('Supper')).not.toBeInTheDocument();
  await act(async () => finish(ok(inbox)));
  expect(screen.getByRole('grid', { name: 'Reservations' })).toHaveTextContent(
    'Supper'
  );
});

test('a historical day chosen in the calendar is sent as a UTC date-only bound', async () => {
  // jsdom has no layout observer for the real HeroUI calendar popover.
  const originalObserver = window.ResizeObserver;
  window.ResizeObserver = class {
    observe = jest.fn();
    unobserve = jest.fn();
    disconnect = jest.fn();
  };
  try {
    mockSearch = 'from=2020-03-08&to=2020-03-10';
    fetchMock.mockResolvedValue(ok(inbox));
    render(<ReservationsPage />);
    await screen.findByRole('grid', { name: 'Reservations' });
    fireEvent.click(screen.getByRole('button', { name: /Open From calendar/ }));
    const calendar = await screen.findByRole('dialog');
    fireEvent.click(
      within(calendar).getByRole('button', { name: 'Monday, March 9, 2020' })
    );
    await waitFor(() =>
      expect(fetchMock.mock.lastCall?.[0]).toBe(
        '/api/reservations?page=1&limit=25&from=2020-03-09&to=2020-03-10'
      )
    );
  } finally {
    window.ResizeObserver = originalObserver;
  }
});

test('equal date bounds stay editable and clearing recovers the valid open-ended query', async () => {
  mockSearch = 'from=2020-03-08&to=2020-03-08';
  fetchMock.mockResolvedValue(ok(inbox));
  render(<ReservationsPage />);
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Before must be later'
  );
  expect(fetchMock).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Clear Before date' }));
  await screen.findByRole('grid', { name: 'Reservations' });
  expect(fetchMock.mock.calls[0][0]).toBe(
    '/api/reservations?page=1&limit=25&from=2020-03-08'
  );
});

function renderCalendar(now = new Date('2040-01-01T01:00:00.000Z')) {
  jest.useFakeTimers({ now });
  render(<CalendarPage />);
}

const calendarWindow = {
  start: '2040-01-01T00:00:00.000Z',
  end: '2040-01-08T00:00:00.000Z',
};
const cabinId = '507f1f77bcf86cd799439013';
const bookingId = '507f1f77bcf86cd799439014';
const cabinWeek = {
  ...calendarWindow,
  resources: [{ _id: cabinId, name: 'Creek cabin', status: null }],
  boundaryDepartures: [],
  reservations: [
    {
      _id: bookingId,
      cabin: cabinId,
      customer: 'user_guest',
      checkInDate: '2039-12-31T00:00:00.000Z',
      checkOutDate: '2040-01-02T00:00:00.000Z',
      status: 'confirmed',
    },
  ],
};
const diningWeek = {
  ...calendarWindow,
  resources: [
    {
      _id: inbox.rows[0].resourceId,
      name: 'Dinner',
      isAvailable: false,
      maxPeople: 4,
      servingTime: { start: '12:00', end: '22:00' },
    },
  ],
  usage: [],
};
const experienceWeek = {
  ...calendarWindow,
  resources: [{ _id: '507f1f77bcf86cd799439015', name: 'Local hike' }],
  usage: [],
};

test.each([
  [
    'cabin',
    'cabins',
    {
      ...cabinWeek,
      reservations: [{ ...cabinWeek.reservations[0], checkOutDate: 'soon' }],
    },
  ],
  [
    'dining',
    'dining',
    {
      ...diningWeek,
      resources: [{ ...diningWeek.resources[0], maxPeople: '4' }],
    },
  ],
  [
    'experience',
    'experiences',
    {
      ...experienceWeek,
      usage: [
        {
          _id: {
            resourceId: experienceWeek.resources[0]._id,
            date: '2040-01-01',
          },
          used: '3',
        },
      ],
    },
  ],
])(
  'calendar rejects malformed %s data for the active view',
  async (_name, view, payload) => {
    if (view === 'cabins') fetchMock.mockResolvedValueOnce(ok(payload));
    else
      fetchMock
        .mockResolvedValueOnce(ok(cabinWeek))
        .mockResolvedValueOnce(ok(payload));
    renderCalendar();
    if (view !== 'cabins') {
      await screen.findByText('Creek cabin');
      fireEvent.click(
        screen.getByRole('button', {
          name: view === 'dining' ? 'Dining' : 'Experiences',
        })
      );
    }

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Unable to load calendar'
    );
    expect(
      screen.queryByRole('table', { name: 'Occupancy calendar' })
    ).not.toBeInTheDocument();
  }
);

test('calendar preserves a partial date edit when the pending week loads', async () => {
  const pending = Promise.withResolvers<ReturnType<typeof ok>>();
  const january = {
    ...cabinWeek,
    start: '2040-01-31T00:00:00.000Z',
    end: '2040-02-07T00:00:00.000Z',
    reservations: [],
  };
  const february = {
    start: '2040-02-15T00:00:00.000Z',
    end: '2040-02-22T00:00:00.000Z',
  };
  fetchMock
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValueOnce(ok({ ...january, ...february }));
  renderCalendar(new Date(january.start));
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

  // February has no 31st, so the month stays uncommitted until the day is valid.
  const month = screen.getByRole('spinbutton', { name: 'month, Date (UTC)' });
  await user.type(month, '2');
  expect(month).toHaveTextContent('02');
  expect(fetchMock).toHaveBeenCalledTimes(1);

  await act(async () => pending.resolve(ok(january)));
  expect(screen.getByText('Creek cabin')).toBeVisible();

  await user.type(
    screen.getByRole('spinbutton', { name: 'day, Date (UTC)' }),
    '15'
  );
  expect(fetchMock.mock.lastCall?.[0]).toBe(
    `/api/calendar/cabins?${new URLSearchParams(february)}`
  );
  expect(
    screen.getByRole('heading', { name: /February 15, 2040/ })
  ).toBeVisible();
});

test('calendar preserves checkout-day availability in the UTC window', async () => {
  fetchMock.mockResolvedValueOnce(ok(cabinWeek));
  renderCalendar();

  const card = within(await screen.findByRole('article'));
  expect(card.getByText('Occupied')).toBeVisible();
  expect(screen.getByText('Ongoing stay')).toBeVisible();
  expect(screen.getByText('Confirmed')).toBeVisible();
  expect(
    screen.getByRole('link', { name: /Open booking for Creek cabin/ })
  ).toHaveAttribute('href', '/bookings/' + bookingId);
  fireEvent.click(screen.getByRole('button', { name: 'Next day' }));
  expect(card.getByText('Vacant')).toBeVisible();
  expect(screen.getByText('Departure')).toBeVisible();
  expect(screen.getByText('Availability unknown')).toBeVisible();
  expect(card.queryByText('Occupied')).not.toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test('the day roster keeps turnover events and disabled listings distinct, and can clear an empty filter', async () => {
  const outgoing = '507f1f77bcf86cd799439016';
  fetchMock.mockResolvedValueOnce(
    ok({
      ...cabinWeek,
      resources: [{ ...cabinWeek.resources[0], status: 'maintenance' }],
      reservations: [
        { ...cabinWeek.reservations[0], checkInDate: calendarWindow.start },
      ],
      boundaryDepartures: [
        {
          ...cabinWeek.reservations[0],
          _id: outgoing,
          checkOutDate: calendarWindow.start,
          status: 'checked-out',
        },
      ],
    })
  );
  renderCalendar();
  expect(await screen.findByText('Arrival')).toBeVisible();
  expect(screen.getByText('Departure')).toBeVisible();
  expect(screen.getByText('Checked Out')).toBeVisible();
  expect(
    within(screen.getByRole('article')).getByText('Occupied')
  ).toBeVisible();
  expect(screen.getByText(/Unavailable for new bookings/)).toBeVisible();
  expect(
    screen.getByRole('link', {
      name: /Open booking for Creek cabin, Departure/,
    })
  ).toHaveAttribute('href', '/bookings/' + outgoing);
  expect(
    screen.getByRole('link', { name: /Open booking for Creek cabin, Arrival/ })
  ).toHaveAttribute('href', '/bookings/' + bookingId);
  fireEvent.change(screen.getByLabelText('Day filter'), {
    target: { value: 'vacant' },
  });
  expect(screen.getByText('No matching listings')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(screen.getByText('Creek cabin')).toBeVisible();
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test('calendar separates initial loading, retryable failures and an empty catalog', async () => {
  fetchMock
    .mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValueOnce(
      ok({ ...cabinWeek, resources: [], reservations: [] })
    );
  renderCalendar();
  expect(screen.getByLabelText('Calendar results')).toHaveAttribute(
    'aria-busy',
    'true'
  );
  expect(screen.getByText('Loading calendar…')).toBeInTheDocument();
  expect(await screen.findByRole('alert')).toHaveTextContent('Offline');
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByText('No listings yet')).toBeVisible();
  expect(screen.getByLabelText('Calendar results')).toHaveAttribute(
    'aria-busy',
    'false'
  );
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test.each([
  ['valid', cabinWeek],
  ['malformed', { ...cabinWeek, start: 'bad' }],
])(
  'calendar ignores a late %s body after switching views',
  async (_label, late) => {
    let finish: (value: { success: true; data: unknown }) => void = () => {
      throw new Error('body not read');
    };
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: () =>
          new Promise(resolve => {
            finish = resolve;
          }),
      })
      .mockResolvedValueOnce(ok(diningWeek));
    renderCalendar();
    await act(async () => {});
    fireEvent.click(screen.getByRole('button', { name: 'Dining' }));

    expect(await screen.findByText('Dinner')).toBeInTheDocument();
    expect(screen.getByText('0 booked')).toBeInTheDocument();
    expect(
      screen.getByText('Unavailable for new bookings')
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', {
        name: 'Open Dinner reservations on 2040-01-01',
      })
    ).toHaveAttribute(
      'href',
      '/reservations?type=dining&from=2040-01-01&to=2040-01-02&resourceId=' +
        inbox.rows[0].resourceId
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      expect.stringMatching(/^\/api\/calendar\/dining\?start=.*&end=/),
      { cache: 'no-store', signal: expect.any(AbortSignal) }
    );
    expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(true);

    await act(async () => finish({ success: true, data: late }));

    expect(screen.getByText('Dinner')).toBeInTheDocument();
    expect(screen.queryByText('Creek cabin')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  }
);

test.each([
  [
    'a different month',
    { start: '2040-02-01T00:00:00.000Z', end: '2040-03-01T00:00:00.000Z' },
  ],
  ['a shifted start', { start: '2040-01-01T01:00:00.000Z' }],
  ['a shifted end', { end: '2040-01-08T01:00:00.000Z' }],
])(
  'calendar rejects %s for the selected January window',
  async (_name, range) => {
    fetchMock.mockResolvedValueOnce(ok({ ...cabinWeek, ...range }));
    renderCalendar();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Unable to load calendar'
    );
    expect(
      screen.queryByRole('table', { name: 'Occupancy calendar' })
    ).not.toBeInTheDocument();
  }
);

test('desktop ranges and date selection preserve booking links and the selected day across layouts', async () => {
  const matchMedia = window.matchMedia;
  const media = matchMedia('(min-width: 67rem)');
  let wide = true;
  const viewport = new EventTarget();
  const resized = () => {
    viewport.dispatchEvent(new Event('change'));
  };
  window.matchMedia = query =>
    query === media.media
      ? {
          ...media,
          matches: wide,
          addEventListener: viewport.addEventListener.bind(viewport),
          removeEventListener: viewport.removeEventListener.bind(viewport),
        }
      : matchMedia(query);
  try {
    const next = {
      ...cabinWeek.reservations[0],
      _id: '507f1f77bcf86cd799439022',
      checkInDate: cabinWeek.reservations[0].checkOutDate,
      checkOutDate: '2040-01-03T00:00:00.000Z',
    };
    const week = {
      ...cabinWeek,
      reservations: [...cabinWeek.reservations, next],
    };
    fetchMock
      .mockResolvedValueOnce(ok(week))
      .mockResolvedValueOnce(ok({ ...week, end: '2040-01-15T00:00:00.000Z' }))
      .mockResolvedValueOnce(ok({ ...week, end: '2040-02-01T00:00:00.000Z' }));
    renderCalendar();
    const table = within(
      await screen.findByRole('table', { name: 'Occupancy calendar' })
    );
    expect(
      table.getByRole('link', {
        name: /Open booking for Creek cabin, .*Ongoing stay/,
      })
    ).toHaveAttribute('href', '/bookings/' + bookingId);
    expect(
      table.getByRole('link', { name: /Open booking for Creek cabin, Arrival/ })
    ).toHaveAttribute('href', '/bookings/' + next._id);
    expect(table.getAllByRole('columnheader')).toHaveLength(8);
    fireEvent.click(screen.getByRole('button', { name: '2 weeks' }));
    await screen.findByText('Creek cabin');
    expect(screen.getAllByRole('columnheader')).toHaveLength(15);
    fireEvent.click(screen.getByRole('button', { name: 'Month' }));
    await screen.findByText('Creek cabin');
    expect(screen.getAllByRole('columnheader')).toHaveLength(32);
    fireEvent.click(screen.getByRole('button', { name: 'Select Jan 2, 2040' }));
    fireEvent.change(screen.getByLabelText('Day filter'), {
      target: { value: 'arrivals' },
    });
    const emptyDay = screen.getByRole('button', { name: 'Select Jan 3, 2040' });
    emptyDay.focus();
    fireEvent.click(emptyDay);
    expect(screen.getByText('No matching listings')).toBeVisible();
    expect(emptyDay).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Select Jan 2, 2040' }));
    expect(screen.getByText('Creek cabin')).toBeVisible();
    wide = false;
    act(() => resized());
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByText('Departure')).toBeVisible();
    expect(screen.getByText('Arrival')).toBeVisible();
    expect(screen.getByLabelText('Day filter')).toHaveValue('arrivals');
    expect(screen.getByText('Jan 2, 2040')).toBeVisible();
    wide = true;
    act(() => resized());
    expect(
      screen.getByRole('button', { name: 'Select Jan 2, 2040' })
    ).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Month' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(fetchMock).toHaveBeenCalledTimes(3);
  } finally {
    window.matchMedia = matchMedia;
  }
});

test('capacity links follow the selected UTC day and the type-specific totals', async () => {
  const resourceId = diningWeek.resources[0]._id;
  const date = '2040-01-02';
  const hikeId = experienceWeek.resources[0]._id;
  fetchMock
    .mockResolvedValueOnce(ok(cabinWeek))
    .mockResolvedValueOnce(
      ok({
        ...diningWeek,
        usage: [
          { _id: { resourceId, date, time: '18:00' }, used: 4 },
          { _id: { resourceId, date, time: '20:00' }, used: 2 },
        ],
      })
    )
    .mockResolvedValueOnce(
      ok({
        ...experienceWeek,
        usage: [{ _id: { resourceId: hikeId, date }, used: 8 }],
      })
    );
  renderCalendar();
  await screen.findByText('Creek cabin');
  fireEvent.click(screen.getByRole('button', { name: 'Next day' }));
  fireEvent.click(screen.getByRole('button', { name: 'Dining' }));
  expect(await screen.findByText('18:00')).toBeVisible();
  expect(screen.getByText('4 / 4')).toHaveTextContent('Full');
  expect(screen.getByText('20:00')).toBeVisible();
  expect(screen.getByText('2 / 4')).toBeVisible();
  expect(
    screen.getByRole('link', { name: /Open Dinner reservations/ })
  ).toHaveAttribute(
    'href',
    '/reservations?type=dining&from=2040-01-02&to=2040-01-03&resourceId=' +
      resourceId
  );
  fireEvent.click(screen.getByRole('button', { name: 'Experiences' }));
  expect(await screen.findByText('8 booked · uncapped')).toBeVisible();
  expect(
    screen.getByRole('link', { name: /Open Local hike reservations/ })
  ).toHaveAttribute(
    'href',
    '/reservations?type=experience&from=2040-01-02&to=2040-01-03&resourceId=' +
      hikeId
  );
  fireEvent.click(screen.getByRole('button', { name: 'Today' }));
  expect(screen.getByText('0 booked · uncapped')).toBeVisible();
  expect(fetchMock).toHaveBeenCalledTimes(3);
});
