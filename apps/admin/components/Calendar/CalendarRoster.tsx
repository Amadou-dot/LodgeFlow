import { Card, CardBody } from '@heroui/card';
import { Chip } from '@heroui/chip';
import { ArrowUpRight, LogIn, LogOut, Moon } from 'lucide-react';
import Link from 'next/link';
import { OperationsSkeleton } from '@/components/OperationsPage';
import { formatBookingStayDate } from '@/lib/booking-stay-date';
import type {
  CapacitySummary,
  DiningCell,
  ExperienceCell,
  RosterRow,
  StayIdentity,
} from '@/lib/calendar-model';
import { getStatusColor, getStatusLabel } from '@/utils/bookingUtils';

export const linkStyle =
  'rounded-sm text-primary-600 font-medium no-underline underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';
export const shortDate = (date: string) =>
  formatBookingStayDate({ date, style: 'short' });

export function Listing({ row }: { row: RosterRow }) {
  const { catalog } = row;
  return (
    <div className='space-y-1'>
      <h3 className='text-base font-semibold leading-snug [overflow-wrap:anywhere]'>
        {row.name.trim() || 'Listing name unavailable'}
      </h3>
      {row.kind === 'cabin' && (
        <div className='flex items-center gap-1.5 text-sm'>
          <span
            aria-hidden
            className={
              'size-2 rounded-full ' +
              (row.occupancy === 'vacant'
                ? 'bg-default-400'
                : row.occupancy === 'conflict'
                  ? 'bg-danger'
                  : 'bg-primary')
            }
          />
          {row.occupancy === 'vacant'
            ? 'Vacant'
            : row.occupancy === 'conflict'
              ? 'Overlapping stays'
              : 'Occupied'}
        </div>
      )}
      {catalog.state === 'disabled' && (
        <p className='text-xs font-medium text-warning-700'>
          Unavailable for new bookings
          {row.kind === 'cabin' && !row.removed && ` (${catalog.reason})`}
        </p>
      )}
      {row.kind !== 'experience' && catalog.state === 'unknown' && (
        <p className='text-xs text-default-600'>Availability unknown</p>
      )}
      {row.kind === 'dining' && row.capacitySource === 'configured' && (
        <p className='text-xs text-default-600'>
          {row.capacityPerSeating} seats per seating
        </p>
      )}
    </div>
  );
}

function Capacity({ value }: { value: CapacitySummary }) {
  const { used, limit, state } = value;
  if (state === 'invalid') return <span>Invalid capacity</span>;
  return (
    <span className='tabular-nums'>
      {limit === null
        ? `${used} booked · ${state === 'unknown' ? 'limit unknown' : 'uncapped'}`
        : `${used} / ${limit}`}
      {state === 'full' && <span className='ml-1 text-warning-700'>Full</span>}
      {state === 'overbooked' && (
        <span className='ml-1 text-danger-600'>Over by {value.overBy}</span>
      )}
    </span>
  );
}

export function CapacityDetails({
  cell,
}: {
  cell: DiningCell | ExperienceCell;
}) {
  if ('capacity' in cell) return <Capacity value={cell.capacity} />;
  if (!cell.seatings.length)
    return (
      <span>
        0 booked
        {cell.capacitySource === 'uncapped'
          ? ' · uncapped'
          : cell.capacitySource === 'unknown'
            ? ' · limit unknown'
            : ''}
      </span>
    );
  return (
    <span className='flex flex-col gap-1.5'>
      {cell.seatings.map(seating => (
        <span
          key={seating.key}
          className='flex flex-wrap justify-between gap-x-2 [overflow-wrap:anywhere]'
        >
          <span className='font-semibold'>{seating.label}</span>
          <Capacity value={seating.capacity} />
        </span>
      ))}
    </span>
  );
}

const events = {
  departures: { label: 'Departure', icon: LogOut },
  arrivals: { label: 'Arrival', icon: LogIn },
  ongoing: { label: 'Ongoing stay', icon: Moon },
};

function StayDetails({
  stay,
  event,
  listing,
}: {
  stay: StayIdentity;
  event: keyof typeof events;
  listing: string;
}) {
  const { label, icon: Icon } = events[event];
  const dates =
    shortDate(stay.checkInDate) + ' – ' + shortDate(stay.checkOutDate);
  return (
    <div className='border-t border-divider pt-3'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <span className='inline-flex items-center gap-1.5 font-medium'>
          <Icon size={15} aria-hidden />
          {label}
        </span>
        <Chip variant='flat' size='sm' color={getStatusColor(stay.status)}>
          {stay.status ? getStatusLabel(stay.status) : 'Status unknown'}
        </Chip>
      </div>
      <p className='mt-1 text-default-600'>{dates}</p>
      <div className='flex flex-wrap gap-x-5'>
        <Link
          href={stay.reservationHref}
          className={linkStyle + ' inline-flex min-h-11 items-center gap-1'}
          aria-label={`Open booking for ${listing}, ${label}, ${dates}`}
        >
          Open booking <ArrowUpRight size={15} aria-hidden />
        </Link>
        <Link
          href={stay.guestHref}
          className={linkStyle + ' inline-flex min-h-11 items-center'}
          aria-label={`Guest for ${listing}, ${label}, ${dates}`}
        >
          Guest
        </Link>
      </div>
    </div>
  );
}

const grid =
  'grid grid-cols-1 gap-4 @min-[35rem]:grid-cols-2 @min-[58rem]:grid-cols-3 @min-[83rem]:grid-cols-4';
const card = 'min-w-0 border border-default-200';
export function CalendarRoster({ rows }: { rows: RosterRow[] | undefined }) {
  if (!rows)
    return (
      <div className={grid} aria-hidden>
        {[0, 1, 2, 3].map(key => (
          <Card key={key} shadow='none' className={card}>
            <CardBody className='gap-3 p-4'>
              <OperationsSkeleton className='h-3 w-24' />
              <OperationsSkeleton className='h-5 w-36' />
              <OperationsSkeleton className='h-4 w-20' />
              <div className='flex justify-between border-t border-divider pt-3'>
                <OperationsSkeleton className='h-5 w-20' />
                <OperationsSkeleton className='h-5 w-20 rounded-full' />
              </div>
              <OperationsSkeleton className='h-4 w-48' />
              <OperationsSkeleton className='h-6 w-28' />
            </CardBody>
          </Card>
        ))}
      </div>
    );
  return (
    <div className={grid}>
      {rows.map(row => (
        <Card
          as='article'
          key={row.resourceId}
          shadow='none'
          className={card + ' self-start'}
        >
          <CardBody className='gap-3 p-4 text-sm'>
            <div className='space-y-1'>
              <p className='text-xs text-default-600'>
                {row.kind === 'cabin' ? 'Night of ' : ''}
                <time dateTime={row.day}>{shortDate(row.day)}</time>
              </p>
              <Listing row={row} />
            </div>
            {row.kind === 'cabin' ? (
              (['departures', 'arrivals', 'ongoing'] as const).map(event =>
                row[event].map(stay => (
                  <StayDetails
                    key={event + stay.bookingId}
                    listing={row.name}
                    stay={stay}
                    event={event}
                  />
                ))
              )
            ) : (
              <div className='border-t border-divider pt-3'>
                <p className='mb-2 text-xs text-default-600'>
                  {row.kind === 'dining'
                    ? 'Seats by seating time'
                    : 'Participants per day'}
                </p>
                <CapacityDetails cell={row} />
                <Link
                  href={row.href}
                  className={linkStyle + ' flex min-h-11 items-center gap-1'}
                  aria-label={`Open ${row.name} reservations on ${row.day}`}
                >
                  View reservations <ArrowUpRight size={15} aria-hidden />
                </Link>
              </div>
            )}
          </CardBody>
        </Card>
      ))}
    </div>
  );
}
