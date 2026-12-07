import { act, fireEvent, render, screen, within } from '@testing-library/react';
import ReservationsPage from '@/app/(dashboard)/reservations/page';

let mockSearch = '';
jest.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(mockSearch),
}));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ data: undefined }),
}));

const originalFetch = global.fetch;
const fetchMock = jest.fn();
const emptyInbox = {
  ok: true,
  json: async () => ({
    success: true,
    data: { rows: [], page: 1, limit: 25, total: 0 },
  }),
};

beforeEach(() => {
  mockSearch = '';
  fetchMock.mockReset().mockResolvedValue(emptyInbox);
  global.fetch = fetchMock;
});
afterEach(() => {
  global.fetch = originalFetch;
});

function lastQuery() {
  const url: unknown = fetchMock.mock.lastCall?.[0];
  if (typeof url !== 'string') throw new Error('Expected an inbox request');
  return new URL(url, 'https://admin.test').searchParams;
}

function enterDigits(segment: HTMLElement, digits: string) {
  act(() => segment.focus());
  for (const digit of digits) {
    fireEvent(
      segment,
      new InputEvent('beforeinput', {
        inputType: 'insertText',
        data: digit,
        bubbles: true,
        cancelable: true,
      })
    );
  }
}

test('completing a read preserves an in-progress keyboard edit and submits the intended date', async () => {
  mockSearch = 'from=2020-01-31';
  let finish!: (response: typeof emptyInbox) => void;
  fetchMock.mockImplementationOnce(
    () =>
      new Promise(resolve => {
        finish = resolve;
      })
  );
  render(<ReservationsPage />);
  const month = screen.getByRole('spinbutton', { name: 'month, From' });
  enterDigits(month, '2');
  expect(month).toHaveTextContent('02');
  expect(lastQuery().get('from')).toBe('2020-01-31');
  await act(async () => finish(emptyInbox));
  enterDigits(screen.getByRole('spinbutton', { name: 'day, From' }), '15');
  expect(lastQuery().get('from')).toBe('2020-02-15');
  await screen.findByRole('heading', { name: 'No matching reservations' });
});

test.each([
  '2020-03',
  '2020-03-08t12:00:00z',
  '2020-03-08 12:00:00Z',
  '+010000-06-01',
])(
  'keeps the exact link bound %s visible, filterable and clearable',
  async from => {
    mockSearch = new URLSearchParams({ from }).toString();
    render(<ReservationsPage />);
    expect(lastQuery().get('from')).toBe(from);
    await screen.findByRole('heading', { name: 'No matching reservations' });
    expect(screen.getByText(from)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Dining' }));
    expect(lastQuery().get('from')).toBe(from);
    fireEvent.click(screen.getByRole('button', { name: 'Clear From date' }));
    expect(lastQuery().has('from')).toBe(false);
    expect(lastQuery().get('type')).toBe('dining');
    await screen.findByRole('heading', { name: 'No matching reservations' });
  }
);

test('accepts a server-approved range whose unzoned start can fall after its end in the browser timezone', async () => {
  const from = '2026-12-07T22:00:00';
  const to = '2026-12-07T23:00:00Z';
  mockSearch = new URLSearchParams({ from, to }).toString();
  render(<ReservationsPage />);
  expect(lastQuery().get('from')).toBe(from);
  expect(lastQuery().get('to')).toBe(to);
  await screen.findByRole('heading', { name: 'No matching reservations' });
});

test('shows a server-rejected legacy range and lets staff clear just its end', async () => {
  const from = '2026-12-07T22:00:00';
  const to = '2026-12-07';
  mockSearch = new URLSearchParams({ from, to }).toString();
  fetchMock.mockResolvedValueOnce({
    ok: false,
    json: async () => ({ error: 'Invalid date range' }),
  });
  render(<ReservationsPage />);
  expect(lastQuery().get('from')).toBe(from);
  expect(lastQuery().get('to')).toBe(to);
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Invalid date range'
  );
  fireEvent.click(screen.getByRole('button', { name: 'Clear Before date' }));
  expect(lastQuery().get('from')).toBe(from);
  expect(lastQuery().has('to')).toBe(false);
  await screen.findByRole('heading', { name: 'No matching reservations' });
});

test('preserves a year-zero link without displaying the first year AD as its date', async () => {
  mockSearch = 'from=0000-01-15';
  render(<ReservationsPage />);
  await screen.findByRole('heading', { name: 'No matching reservations' });
  expect(lastQuery().get('from')).toBe('0000-01-15');
  expect(screen.getByText('0000-01-15')).toBeVisible();
  expect(
    screen.getByRole('spinbutton', { name: 'year, From' })
  ).toHaveTextContent('yyyy');
});

describe('calendar navigation', () => {
  const originalObserver = window.ResizeObserver;
  beforeAll(() => {
    window.ResizeObserver = class {
      observe = jest.fn();
      unobserve = jest.fn();
      disconnect = jest.fn();
    };
  });
  afterAll(() => {
    window.ResizeObserver = originalObserver;
  });

  test.each([
    {
      label: 'From',
      key: 'from',
      start: '1900-01-15',
      direction: 'Previous',
      day: 'December 16, 1899',
      selected: '1899-12-16',
    },
    {
      label: 'Before',
      key: 'to',
      start: '2099-12-15',
      direction: 'Next',
      day: 'January 16, 2100',
      selected: '2100-01-16',
    },
  ])(
    'the $label calendar can cross the built-in year limit and reopen the selected day',
    async ({ label, key, start, direction, day, selected }) => {
      mockSearch = new URLSearchParams({ from: '', [key]: start }).toString();
      render(<ReservationsPage />);
      await screen.findByRole('heading', { name: 'No matching reservations' });
      const trigger = screen.getByRole('button', {
        name: new RegExp('Open ' + label + ' calendar'),
      });
      fireEvent.click(trigger);
      const calendar = within(await screen.findByRole('dialog'));
      const [move] = calendar
        .getAllByRole('button', { name: direction, exact: true })
        .filter(button => button.tabIndex === 0);
      expect(move).toBeEnabled();
      fireEvent.click(move);
      fireEvent.click(
        await calendar.findByRole('button', { name: new RegExp(day) })
      );
      expect(lastQuery().get(key)).toBe(selected);
      fireEvent.click(trigger);
      const reopened = within(await screen.findByRole('dialog'));
      expect(
        reopened.getByRole('button', { name: new RegExp(day) })
      ).toBeVisible();
    }
  );

  test('opens the year selector around the month staff are browsing', async () => {
    mockSearch = 'from=1800-01-15';
    render(<ReservationsPage />);
    await screen.findByRole('heading', { name: 'No matching reservations' });
    fireEvent.click(screen.getByRole('button', { name: /Open From calendar/ }));
    const calendar = within(await screen.findByRole('dialog'));
    fireEvent.click(calendar.getByRole('button', { name: 'Previous' }));
    fireEvent.click(
      calendar.getByRole('button', { name: 'switch to year and month view' })
    );
    expect(
      calendar.getByRole('button', { name: '1799', exact: true })
    ).toHaveAttribute('tabindex', '0');
  });

  test('selects a day in the last four-digit year', async () => {
    mockSearch = 'from=9999-06-15';
    render(<ReservationsPage />);
    await screen.findByRole('heading', { name: 'No matching reservations' });
    fireEvent.click(screen.getByRole('button', { name: /Open From calendar/ }));
    const calendar = within(await screen.findByRole('dialog'));
    fireEvent.click(calendar.getByRole('button', { name: /June 16, 9999/ }));
    expect(lastQuery().get('from')).toBe('9999-06-16');
  });
});

test.each(['Filter reservations', 'Reservation results'])(
  'Clear filters in %s clears incomplete and applied dates together',
  async regionName => {
    mockSearch = 'from=2020-03-08';
    render(<ReservationsPage />);
    await screen.findByRole('heading', { name: 'No matching reservations' });
    enterDigits(screen.getByRole('spinbutton', { name: 'month, Before' }), '2');
    expect(
      screen.getByRole('spinbutton', { name: 'month, Before' })
    ).toHaveTextContent('02');
    const clear = within(
      screen.getByRole('region', { name: regionName })
    ).getByRole('button', { name: 'Clear filters' });
    act(() => clear.focus());
    fireEvent.click(clear);
    await screen.findByRole('heading', { name: 'No reservations yet' });
    expect(
      screen.getByRole('spinbutton', { name: 'month, Before' })
    ).toHaveTextContent('mm');
    expect(
      screen.getByRole('spinbutton', { name: 'day, From' })
    ).toHaveTextContent('dd');
    expect(lastQuery().toString()).toBe('page=1&limit=25');
  }
);

test('individual and global clear reset partial dates even with no active query filters', async () => {
  mockSearch = 'from=';
  render(<ReservationsPage />);
  await screen.findByRole('heading', { name: 'No reservations yet' });
  enterDigits(screen.getByRole('spinbutton', { name: 'month, From' }), '3');
  enterDigits(screen.getByRole('spinbutton', { name: 'month, Before' }), '2');
  const clearBefore = screen.getByRole('button', { name: 'Clear Before date' });
  expect(clearBefore).toBeEnabled();
  fireEvent.click(clearBefore);
  expect(
    screen.getByRole('spinbutton', { name: 'month, Before' })
  ).toHaveTextContent('mm');
  expect(
    screen.getByRole('spinbutton', { name: 'month, From' })
  ).toHaveTextContent('03');
  expect(
    screen.getByRole('button', { name: /Open Before calendar/ })
  ).toHaveFocus();
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(
    screen.getByRole('spinbutton', { name: 'month, From' })
  ).toHaveTextContent('mm');
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
