'use client';

import { Button } from '@heroui/button';
import { Inbox } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useMemo } from 'react';
import {
  CalendarControls,
  matchesFilter,
  useCalendarControls,
} from '@/components/Calendar/CalendarControls';
import { CalendarRoster } from '@/components/Calendar/CalendarRoster';
import { CalendarTimeline } from '@/components/Calendar/CalendarTimeline';
import { OperationsPage, OperationsError } from '@/components/OperationsPage';
import { useResourceLoad } from '@/hooks/useResourceLoad';
import { formatBookingStayDate } from '@/lib/booking-stay-date';
import {
  buildCabinView,
  calendarDays,
  buildDiningView,
  buildExperienceView,
} from '@/lib/calendar-model';
import { readCalendarResponse } from '@/lib/validations/reservation-calendar-json';
import type { CalendarKind } from '@/types/reservation-calendar';

const description = {
  cabins: 'Stays occupy the check-in night through the night before checkout.',
  dining: 'Seats are counted separately for each seating time.',
  experiences: 'Participant counts include all sessions on the same day.',
};
const rangeLabel = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

async function readCalendar({
  kind,
  response,
}: {
  kind: CalendarKind;
  response: Response;
}) {
  switch (kind) {
    case 'cabins':
      return {
        kind,
        data: await readCalendarResponse({ kind, response }),
      } as const;
    case 'dining':
      return {
        kind,
        data: await readCalendarResponse({ kind, response }),
      } as const;
    case 'experiences':
      return {
        kind,
        data: await readCalendarResponse({ kind, response }),
      } as const;
  }
}

export default function CalendarPage() {
  const controls = useCalendarControls();
  const {
    kind,
    selection: { start, end, day },
    timeline,
    filter,
  } = controls;
  const selectedDay = day.toString();
  const endpoint = `/api/calendar/${kind}?${new URLSearchParams({ start, end })}`;
  const request = useCallback(
    async (signal: AbortSignal) => {
      const response = await fetch(endpoint, { signal, cache: 'no-store' });
      const calendar = await readCalendar({ kind, response });
      if (calendar.data.start !== start || calendar.data.end !== end)
        throw new Error('Unable to load calendar');
      return calendar;
    },
    [endpoint, kind, start, end]
  );
  const { state, reload } = useResourceLoad({
    resourceKey: endpoint,
    request,
    retainDataOnError: false,
  });
  const calendar = state.data;
  const view = useMemo(() => {
    if (!calendar) return undefined;
    switch (calendar.kind) {
      case 'cabins':
        return buildCabinView({ data: calendar.data, selectedDay });
      case 'dining':
        return buildDiningView({ data: calendar.data, selectedDay });
      case 'experiences':
        return buildExperienceView({ data: calendar.data, selectedDay });
    }
  }, [calendar, selectedDay]);
  const rows = view?.roster
    .map((listing, index) => ({ listing, timeline: view.timeline[index] }))
    .filter(({ listing }) => matchesFilter({ row: listing, filter }));
  const days = view?.days ?? calendarDays({ start, end });
  const heading =
    controls.desktop === null
      ? null
      : timeline
        ? rangeLabel.formatRange(
            new Date(start),
            new Date(days[days.length - 1])
          )
        : formatBookingStayDate({ date: selectedDay, style: 'long-weekday' });
  const loading = state.kind === 'loading';
  const filtered = Boolean(filter && view?.roster.length);
  return (
    <OperationsPage
      title='Occupancy calendar'
      width='full'
      description='Plan cabin stays, dining seatings, and experiences.'
      action={
        <Button
          as={Link}
          href='/reservations'
          color='primary'
          variant='flat'
          className='h-11 min-w-11 px-0 sm:px-4'
          aria-label='Reservations inbox'
          startContent={<Inbox aria-hidden size={17} />}
        >
          <span className='sr-only sm:not-sr-only'>Reservations inbox</span>
        </Button>
      }
    >
      <div className='@container space-y-5'>
        <CalendarControls controls={controls} />
        <p role='status' className='sr-only'>
          {loading
            ? 'Loading calendar…'
            : rows && `${heading}. ${rows.length} listings.`}
        </p>
        <section
          aria-busy={loading}
          aria-label='Calendar results'
          className='space-y-3'
        >
          <div>
            <div className='flex flex-wrap items-baseline justify-between gap-1'>
              <h2 className='text-lg font-semibold'>{heading}</h2>
              {rows && (
                <span className='text-sm text-default-600'>
                  {rows.length} {rows.length === 1 ? 'listing' : 'listings'}
                </span>
              )}
            </div>
            <p className='mt-1 text-xs text-default-600'>
              {description[kind]} Dates use UTC.
            </p>
          </div>
          {view?.issues.some(issue => issue.code === 'invalid-stay') && (
            <OperationsError message='Some stays have invalid dates. Check the bookings before relying on occupancy.' />
          )}
          {state.kind === 'error' ? (
            <>
              <OperationsError message={state.message} />
              <Button
                variant='bordered'
                onPress={() => void reload().catch(() => {})}
              >
                Retry
              </Button>
            </>
          ) : (
            <>
              {timeline && (filtered || rows?.length !== 0) && (
                <CalendarTimeline
                  rows={rows}
                  days={days}
                  selected={selectedDay}
                  onSelect={controls.selectDay}
                />
              )}
              {rows?.length === 0 ? (
                <div className='space-y-3 rounded-2xl border border-default-200 bg-content1 px-4 py-12 text-center'>
                  <h3 className='text-lg font-semibold'>
                    {filtered ? 'No matching listings' : 'No listings yet'}
                  </h3>
                  {filtered ? (
                    <Button
                      variant='flat'
                      color='primary'
                      onPress={() => controls.setFilter('')}
                    >
                      Clear filters
                    </Button>
                  ) : (
                    <p className='text-sm text-default-600'>
                      Listings will appear here when added to the catalog.
                    </p>
                  )}
                </div>
              ) : (
                !timeline && (
                  <CalendarRoster rows={rows?.map(row => row.listing)} />
                )
              )}
            </>
          )}
        </section>
      </div>
    </OperationsPage>
  );
}
