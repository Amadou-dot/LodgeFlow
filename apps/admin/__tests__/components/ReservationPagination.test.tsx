/** @jest-environment ./__tests__/setup/fetch-jsdom.cjs */
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ReservationsPage from '@/app/(dashboard)/reservations/page';
import type { ReservationInboxJson } from '@/types/reservation-calendar';

jest.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams('type=dining&from=2024-02-12'),
}));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ data: undefined }),
}));

function pageResponse({ page, total = 80 }: { page: number; total?: number }) {
  const start = (page - 1) * 25;
  const data: ReservationInboxJson = {
    page,
    limit: 25,
    total,
    rows: Array.from(
      { length: Math.max(0, Math.min(25, total - start)) },
      (_, index) => ({
        _id: String(start + index + 1).padStart(24, '0'),
        type: 'dining',
        date: '2030-06-01T00:00:00.000Z',
        endDate: null,
        time: '18:00',
        partySize: 2,
        resourceId: '507f1f77bcf86cd799439012',
        resourceName: `Supper on page ${page}`,
        customer: 'user_one',
        customerName: 'Avery',
        totalPrice: 10,
        createdAt: '2024-01-01T00:00:00.000Z',
      })
    ),
  };
  return Response.json({ success: true, data });
}

const fetchMock = jest.mocked(fetch);
beforeEach(() => {
  fetchMock.mockReset();
});

test.each([
  ['a populated inbox', () => pageResponse({ page: 1, total: 1 })],
  ['an empty inbox', () => pageResponse({ page: 1, total: 0 })],
  [
    'a rejected read',
    () => Response.json({ error: 'Access denied' }, { status: 403 }),
  ],
] as const)(
  'Refresh keeps focus and ignores repeated presses while reloading after %s',
  async (_state, initialResponse) => {
    const initial = Promise.withResolvers<Response>();
    const pending = Promise.withResolvers<Response>();
    fetchMock
      .mockReturnValueOnce(initial.promise)
      .mockReturnValueOnce(pending.promise)
      .mockResolvedValueOnce(pageResponse({ page: 1, total: 1 }));
    const user = userEvent.setup();
    render(<ReservationsPage />);
    const refresh = screen.getByRole('button', {
      name: 'Refresh reservations',
    });
    fireEvent.click(refresh);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await act(async () => initial.resolve(initialResponse()));
    act(() => refresh.focus());
    await user.keyboard('{Enter}');
    expect(refresh).toHaveFocus();
    await user.tab();
    await user.tab({ shift: true });
    expect(refresh).toHaveFocus();
    expect(refresh).toHaveAttribute('aria-disabled', 'true');
    await user.keyboard('{Enter} ');
    await user.click(refresh);
    fireEvent.click(refresh);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await act(async () => pending.resolve(pageResponse({ page: 1, total: 1 })));
    expect(refresh).toHaveFocus();
    expect(refresh).not.toHaveAttribute('aria-disabled', 'true');
    await user.keyboard('{Enter}');
    expect(fetchMock).toHaveBeenCalledTimes(3);
  }
);

test('Next keeps keyboard focus during and after paging, and advances only once per completed read', async () => {
  const second = Promise.withResolvers<Response>();
  fetchMock
    .mockResolvedValueOnce(pageResponse({ page: 1 }))
    .mockReturnValueOnce(second.promise)
    .mockResolvedValueOnce(pageResponse({ page: 3 }));
  const user = userEvent.setup();
  render(<ReservationsPage />);
  const next = await screen.findByRole('button', { name: /next page/i });
  act(() => next.focus());
  await user.keyboard('{Enter}');
  expect(next).toHaveFocus();
  const results = screen.getByRole('region', { name: 'Reservation results' });
  expect(results).not.toHaveTextContent('Supper on page 1');
  await user.keyboard('{Enter} ');
  fireEvent.click(next);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  await act(async () => second.resolve(pageResponse({ page: 2 })));
  expect(results).toHaveTextContent('Supper on page 2');
  expect(next).toHaveFocus();
  await user.keyboard('{Enter}');
  expect(await screen.findByText('Page 3 of 4')).toBeInTheDocument();
});

test('a rejected later page hides the total through retry and lets staff return to the first page with their filters', async () => {
  const retry = Promise.withResolvers<Response>();
  const denied = () =>
    Response.json({ success: false, error: 'Access denied' }, { status: 403 });
  fetchMock
    .mockResolvedValueOnce(pageResponse({ page: 1 }))
    .mockResolvedValueOnce(denied())
    .mockReturnValueOnce(retry.promise)
    .mockResolvedValueOnce(pageResponse({ page: 1 }));
  const user = userEvent.setup();
  render(<ReservationsPage />);
  await user.click(await screen.findByRole('button', { name: /next page/i }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Access denied');
  const results = screen.getByRole('region', { name: 'Reservation results' });
  expect(results).not.toHaveTextContent(/Supper|of 4|80/);
  await user.click(screen.getByRole('button', { name: 'Retry' }));
  expect(results).not.toHaveTextContent(/Supper|of 4|80/);
  await act(async () => retry.resolve(denied()));
  await user.click(screen.getByRole('button', { name: 'Back to first page' }));
  expect(await screen.findByText('Page 1 of 4')).toBeInTheDocument();
  expect(fetchMock.mock.lastCall?.[0]).toBe(
    '/api/reservations?page=1&limit=25&type=dining&from=2024-02-12'
  );
});

test('changing filters while paging drops the previous total and ignores the late page', async () => {
  const second = Promise.withResolvers<Response>();
  const filtered = Promise.withResolvers<Response>();
  fetchMock
    .mockResolvedValueOnce(pageResponse({ page: 1 }))
    .mockReturnValueOnce(second.promise)
    .mockReturnValueOnce(filtered.promise);
  const user = userEvent.setup();
  render(<ReservationsPage />);
  await user.click(await screen.findByRole('button', { name: /next page/i }));
  await user.click(screen.getByRole('button', { name: 'Experiences' }));
  const results = screen.getByRole('region', { name: 'Reservation results' });
  expect(results).not.toHaveTextContent(/Supper|of 4|80/);
  await act(async () => second.resolve(pageResponse({ page: 2 })));
  expect(results).not.toHaveTextContent(/Supper|of 4|80/);
  await act(async () => filtered.resolve(pageResponse({ page: 1, total: 0 })));
  expect(results).toHaveTextContent('No matching reservations');
});

test('a page emptied by intervening changes can return to the first filtered page', async () => {
  fetchMock
    .mockResolvedValueOnce(pageResponse({ page: 1 }))
    .mockResolvedValueOnce(pageResponse({ page: 2, total: 1 }))
    .mockResolvedValueOnce(pageResponse({ page: 1, total: 1 }));
  const user = userEvent.setup();
  render(<ReservationsPage />);
  await user.click(await screen.findByRole('button', { name: /next page/i }));
  expect(await screen.findByText('No reservations on this page')).toBeVisible();
  expect(screen.queryByText('Page 2 of 4')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Back to first page' }));
  expect(await screen.findByText('Page 1 of 1')).toBeInTheDocument();
});
