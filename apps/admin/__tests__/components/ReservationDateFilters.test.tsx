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
