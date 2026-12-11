import { parseDate, type CalendarDate } from '@internationalized/date';
import { ArrowUpRight, LogOut } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { OperationsSkeleton } from '@/components/OperationsPage';
import type {
  CabinTimelineRow,
  RosterRow,
  TimelineRow,
} from '@/lib/calendar-model';
import { getStatusColor, getStatusLabel } from '@/utils/bookingUtils';
import {
  CapacityDetails,
  Listing,
  linkStyle,
  shortDate,
} from './CalendarRoster';

const weekday = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC',
  weekday: 'short',
});
const monthDay = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC',
  month: 'short',
  day: 'numeric',
});
const dates = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});
const tones = {
  primary: 'bg-primary-100 text-primary-800 border-primary-500',
  success: 'bg-success-100 text-success-800 border-success-500',
  warning: 'bg-warning-100 text-warning-800 border-warning-500',
  default: 'bg-default-100 text-foreground border-default-500',
  danger: 'bg-danger-100 text-danger-800 border-danger-500',
  secondary: 'bg-secondary-100 text-secondary-800 border-secondary-500',
};

function CabinNights({
  row,
  days,
  selected,
}: {
  row: CabinTimelineRow;
  days: string[];
  selected: string;
}) {
  const lanes = row.bars.reduce((max, bar) => Math.max(max, bar.lane + 1), 0);
  const departures = row.events.filter(event => event.event === 'departure');
  return (
    <td colSpan={days.length} className='h-px border-b border-divider p-0'>
      <div
        className='relative grid h-full min-h-20 items-center py-1 text-xs'
        style={{
          gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))`,
        }}
      >
        {days.map((day, index) => (
          <div
            key={day}
            aria-hidden
            className={
              'pointer-events-none absolute inset-0 border-r border-divider ' +
              (day === selected ? 'bg-primary-50/60' : '')
            }
            style={{ gridColumn: `${index + 1} / span 1` }}
          />
        ))}
        {row.bars.map(bar => (
          <Link
            key={bar.bookingId}
            prefetch={false}
            href={bar.reservationHref}
            style={{
              gridColumn: `${bar.startColumn + 1} / ${bar.endColumnExclusive + 1}`,
              gridRow: bar.lane + 1,
            }}
            className={`relative m-1 rounded-lg border-l-4 p-2 no-underline hover:ring-2 hover:ring-primary focus-visible:outline-2 focus-visible:outline-primary ${tones[getStatusColor(bar.status)]}`}
          >
            <span className='sticky left-[12.75rem] inline-block max-w-full'>
              <span className='sr-only'>Open booking for {row.name}, </span>
              <span className='flex flex-wrap items-center gap-x-2 gap-y-0.5'>
                <span className='font-semibold'>
                  {bar.continuesBefore ? '‹ Ongoing stay' : 'Arrival'}
                </span>
                <span>
                  {bar.status ? getStatusLabel(bar.status) : 'Status unknown'}
                </span>
              </span>
              <span className='mt-0.5 block'>
                {dates.formatRange(
                  new Date(bar.checkInDate),
                  new Date(bar.checkOutDate)
                )}
                {bar.continuesAfter && ' ›'}
              </span>
            </span>
          </Link>
        ))}
        {days.map((day, index) => {
          const events = departures.filter(event => event.day === day);
          if (!events.length) return null;
          return (
            <div
              key={'out' + day}
              className='relative mx-1'
              style={{ gridColumn: index + 1, gridRow: lanes + 1 }}
            >
              {events.map(stay => (
                <Link
                  key={stay.bookingId}
                  href={stay.reservationHref}
                  prefetch={false}
                  className={
                    linkStyle +
                    ' flex min-h-11 flex-col justify-center px-1 py-1'
                  }
                >
                  <span className='sr-only'>
                    {row.name} on {day},{' '}
                  </span>
                  <span className='flex items-center gap-1'>
                    <LogOut size={13} aria-hidden />
                    {stay.checkInDay === stay.checkOutDay
                      ? 'Arrival and departure'
                      : 'Departure'}
                  </span>
                  {!row.bars.some(bar => bar.bookingId === stay.bookingId) && (
                    <span className='text-default-600'>
                      {stay.status
                        ? getStatusLabel(stay.status)
                        : 'Status unknown'}
                      <br />
                      {dates.formatRange(
                        new Date(stay.checkInDate),
                        new Date(stay.checkOutDate)
                      )}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          );
        })}
      </div>
    </td>
  );
}

function CapacityDays({
  row,
  selected,
}: {
  row: Exclude<TimelineRow, CabinTimelineRow>;
  selected: string;
}) {
  return row.cells.map(cell => (
    <td
      key={cell.day}
      className={
        'border-b border-r border-divider p-1 text-xs ' +
        (cell.day === selected ? 'bg-primary-50/60' : '')
      }
    >
      <Link
        href={cell.href}
        prefetch={false}
        className={
          linkStyle +
          ' flex min-h-14 flex-col justify-center p-1 hover:bg-default-100'
        }
      >
        <span className='sr-only'>
          Open {row.name} reservations on {cell.day},{' '}
        </span>
        <CapacityDetails cell={cell} />
        <ArrowUpRight aria-hidden size={12} className='mt-1 self-end' />
      </Link>
    </td>
  ));
}

const corner =
  'sticky top-0 z-10 border-b border-r border-divider bg-default-100';
const firstColumn =
  'sticky left-0 z-10 w-48 border-b border-r border-divider bg-content1 p-3 text-left font-normal';
export function CalendarTimeline({
  rows,
  days,
  selected,
  onSelect,
}: {
  rows: { listing: RosterRow; timeline: TimelineRow }[] | undefined;
  days: string[];
  selected: string;
  onSelect: (day: CalendarDate) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const active = useRef<HTMLTableCellElement>(null);
  useEffect(() => {
    const panel = scroller.current;
    const column = active.current;
    if (!panel || !column) return;
    const right = column.offsetLeft + column.offsetWidth;
    const left =
      column.offsetLeft -
      (column.parentElement?.firstElementChild?.clientWidth ?? 0);
    if (left < panel.scrollLeft) panel.scrollLeft = left;
    else if (right > panel.scrollLeft + panel.clientWidth)
      panel.scrollLeft = right - panel.clientWidth;
  }, [selected, days[0], rows === undefined]);
  return (
    <div
      className='relative max-h-[65vh] overflow-auto scroll-pl-52 scroll-pt-20 rounded-2xl border border-default-200 bg-content1'
      ref={scroller}
      aria-hidden={!rows || undefined}
    >
      <table
        aria-label='Occupancy calendar'
        className='w-full table-fixed border-separate border-spacing-0 text-sm'
        style={{ minWidth: `${12 + days.length * 7.25}rem` }}
      >
        <thead>
          <tr>
            <th
              scope='col'
              className={corner + ' left-0 z-20 w-48 px-3 text-left'}
            >
              Listing
              <span className='block text-xs font-normal text-default-600'>
                {shortDate(selected)}
              </span>
            </th>
            {days.map(day => (
              <th
                key={day}
                scope='col'
                ref={day === selected ? active : null}
                className={corner}
              >
                <button
                  type='button'
                  disabled={!rows}
                  aria-pressed={day === selected}
                  aria-label={'Select ' + shortDate(day)}
                  onClick={() => onSelect(parseDate(day))}
                  className='w-full rounded-lg py-2 hover:bg-default-200 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground'
                >
                  <span className='block text-xs font-normal'>
                    {weekday.format(new Date(day))}
                  </span>
                  {monthDay.format(new Date(day))}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows
            ? rows.map(({ listing, timeline }) => (
                <tr key={listing.resourceId}>
                  <th scope='row' className={firstColumn}>
                    <Listing row={listing} />
                    {timeline.kind === 'cabin' &&
                      timeline.conflictDays.length > 0 && (
                        <p className='mt-1 text-xs text-danger-600'>
                          Overlap on{' '}
                          {timeline.conflictDays.map(shortDate).join(', ')}
                        </p>
                      )}
                  </th>
                  {timeline.kind === 'cabin' ? (
                    <CabinNights
                      row={timeline}
                      days={days}
                      selected={selected}
                    />
                  ) : (
                    <CapacityDays row={timeline} selected={selected} />
                  )}
                </tr>
              ))
            : [0, 1, 2, 3].map(index => (
                <tr key={index}>
                  <th className={firstColumn}>
                    <OperationsSkeleton className='h-4 w-28' />
                    <OperationsSkeleton className='mt-2 h-3 w-16' />
                  </th>
                  {days.map((day, column) => (
                    <td
                      key={day}
                      className='h-20 border-b border-r border-divider p-2'
                    >
                      {(index + column) % 3 !== 0 && (
                        <OperationsSkeleton className='h-12 w-full rounded-lg' />
                      )}
                    </td>
                  ))}
                </tr>
              ))}
        </tbody>
      </table>
    </div>
  );
}
