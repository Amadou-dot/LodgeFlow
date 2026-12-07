'use client';

import { Button } from '@heroui/button';
import { CalendarDays, Inbox, ListFilter, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useState } from 'react';
import {
  OperationsError,
  OperationsPage,
  OperationsPagination,
} from '@/components/OperationsPage';
import {
  emptyReservationFilters,
  ReservationFilters,
  reservationDateError,
} from '@/components/ReservationFilters';
import { ReservationRecords } from '@/components/ReservationRecords';
import { useResourceLoad } from '@/hooks/useResourceLoad';
import { useSettings } from '@/hooks/useSettings';
import { readReservationInboxResponse } from '@/lib/validations/reservation-calendar-json';

export default function ReservationsPage() {
  const search = useSearchParams();
  const [filters, setFilters] = useState(() => ({
    ...emptyReservationFilters,
    type: search.get('type') ?? '',
    resourceId: search.get('resourceId') ?? '',
    from: search.get('from') ?? new Date().toISOString().slice(0, 10),
    to: search.get('to') ?? '',
  }));
  const [{ page, previousTotal }, setPagination] = useState<{
    page: number;
    previousTotal?: number;
  }>({ page: 1 });
  const [dateResetKey, setDateResetKey] = useState(0);
  const { data: settings } = useSettings();
  const hasFilters = Object.values(filters).some(Boolean);
  const invalidDate = reservationDateError(filters);
  const dateError = invalidDate?.message;
  const params = new URLSearchParams({ page: String(page), limit: '25' });
  for (const [key, value] of Object.entries(filters))
    if (value) params.set(key, value);
  const endpoint = '/api/reservations?' + params;
  const request = useCallback(
    async (signal: AbortSignal) => {
      if (dateError) throw new Error(dateError);
      const response = await fetch(endpoint, { signal, cache: 'no-store' });
      return readReservationInboxResponse(response);
    },
    [dateError, endpoint]
  );
  const { state, reload } = useResourceLoad({
    resourceKey: endpoint,
    request,
    retainDataOnError: false,
  });
  const data = state.data;
  const loading = state.kind === 'loading';
  const initialLoad = loading && !data;
  // Only a page change within the current filters carries its known total.
  const pagerTotal = data?.total ?? previousTotal;
  const refresh = () => {
    setPagination({ page });
    void reload().catch(() => {});
  };
  const changeFilters = (changes: Partial<typeof filters>) => {
    setFilters(current => ({ ...current, ...changes }));
    setPagination({ page: 1 });
  };
  const clearFilters = () => {
    setDateResetKey(current => current + 1);
    if (hasFilters) changeFilters(emptyReservationFilters);
  };
  const backToFirstPage = page > 1 && (
    <Button
      color='primary'
      variant='flat'
      onPress={() => setPagination({ page: 1 })}
    >
      Back to first page
    </Button>
  );

  return (
    <OperationsPage
      title='Reservations'
      description='Manage cabin stays, dining seatings, and experiences.'
      action={
        <div className='flex gap-1.5'>
          <Button
            variant='bordered'
            className='h-11 min-w-11 border-1 px-0 aria-disabled:cursor-default aria-disabled:opacity-disabled lg:px-4'
            aria-label='Refresh reservations'
            aria-disabled={loading || undefined}
            onPress={loading ? undefined : refresh}
            disableRipple={loading}
            isDisabled={Boolean(dateError)}
            startContent={
              <RefreshCw
                aria-hidden
                size={16}
                className={loading && data ? 'motion-safe:animate-spin' : ''}
              />
            }
          >
            <span className='sr-only lg:not-sr-only'>Refresh</span>
          </Button>
          <Button
            as={Link}
            href='/calendar'
            color='primary'
            variant='flat'
            aria-label='Occupancy calendar'
            className='h-11 min-w-11 px-0 lg:px-4'
            startContent={<CalendarDays aria-hidden size={16} />}
          >
            <span className='sr-only lg:not-sr-only'>Occupancy calendar</span>
          </Button>
        </div>
      }
    >
      <div className='@container flex flex-col gap-6'>
        <ReservationFilters
          filters={filters}
          dateResetKey={dateResetKey}
          invalidDate={invalidDate}
          onChange={changeFilters}
          onClear={clearFilters}
        />
        {!dateError && (
          <>
            <p role='status' className='sr-only'>
              {initialLoad
                ? 'Loading reservations…'
                : loading
                  ? 'Refreshing reservations…'
                  : state.kind === 'ready'
                    ? `${state.data.total} reservations. Page ${page}.`
                    : ''}
            </p>
            <section
              aria-label='Reservation results'
              aria-busy={loading}
              className='space-y-4'
            >
              {state.kind === 'error' ? (
                <>
                  <OperationsError message={state.message} />
                  <div className='flex flex-wrap gap-2'>
                    <Button variant='bordered' onPress={refresh}>
                      Retry
                    </Button>
                    {backToFirstPage}
                  </div>
                </>
              ) : (
                <>
                  <div className='flex flex-wrap items-center justify-between gap-2'>
                    <div className='flex items-center gap-2'>
                      <h2 className='font-semibold'>
                        {filters.type ? (
                          <span className='capitalize'>
                            {filters.type} reservations
                          </span>
                        ) : (
                          'All reservations'
                        )}
                      </h2>
                      {data && (
                        <span className='rounded-md border border-default-200 px-2 text-xs tabular-nums text-default-600'>
                          {data.total}
                        </span>
                      )}
                    </div>
                    <span aria-hidden className='text-xs text-default-500'>
                      {initialLoad
                        ? 'Loading…'
                        : loading
                          ? 'Refreshing…'
                          : 'Earliest first'}
                    </span>
                  </div>
                  {data && !data.rows.length ? (
                    <div className='flex flex-col items-center gap-3 rounded-2xl border border-default-200 bg-content1 px-4 py-12 text-center'>
                      {hasFilters ? (
                        <ListFilter
                          size={28}
                          aria-hidden
                          className='text-default-500'
                        />
                      ) : (
                        <Inbox
                          size={28}
                          aria-hidden
                          className='text-default-500'
                        />
                      )}
                      <h3 className='text-lg font-semibold'>
                        {page > 1
                          ? 'No reservations on this page'
                          : hasFilters
                            ? 'No matching reservations'
                            : 'No reservations yet'}
                      </h3>
                      {page > 1 ? (
                        backToFirstPage
                      ) : hasFilters ? (
                        <>
                          <p className='text-sm text-default-600'>
                            Try another date or status, or clear your filters to
                            see all reservations.
                          </p>
                          <Button
                            color='primary'
                            variant='flat'
                            onPress={clearFilters}
                          >
                            Clear filters
                          </Button>
                        </>
                      ) : (
                        <p className='text-sm text-default-600'>
                          Cabin, dining, and experience reservations will appear
                          here.
                        </p>
                      )}
                    </div>
                  ) : (
                    <ReservationRecords
                      rows={data?.rows}
                      currency={settings?.currency}
                    />
                  )}
                  {pagerTotal !== undefined &&
                    (!data || data.rows.length > 0) && (
                      <OperationsPagination
                        page={page}
                        total={pagerTotal}
                        loading={loading}
                        onChange={page =>
                          setPagination({ page, previousTotal: pagerTotal })
                        }
                      />
                    )}
                </>
              )}
            </section>
          </>
        )}
      </div>
    </OperationsPage>
  );
}
