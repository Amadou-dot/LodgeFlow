import type { ReactNode } from 'react';
import Link from 'next/link';
import { Card, CardBody } from '@heroui/card';
import { Chip } from '@heroui/chip';
import {
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from '@heroui/table';
import { Users } from 'lucide-react';
import { MoneyError } from '@lodgeflow/database/money';
import { formatBookingStayDate } from '@/lib/booking-stay-date';
import { UNAVAILABLE_GUEST_NAME } from '@/lib/guest-display';
import {
  reservationHref,
  type ReservationRow,
} from '@/lib/reservation-options';
import { getStatusColor, getStatusLabel } from '@/utils/bookingUtils';
import { formatSettingsCurrency, getInitials } from '@/utils/utilityFunctions';
import { listingTypes } from './ReservationFilters';
import { OperationsSkeleton } from './OperationsPage';

type Currency = string | null | undefined;
const linkStyle =
  'rounded-sm no-underline hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';
const caption = 'text-xs text-default-500';

function reservationTotal({
  amount,
  currency,
}: {
  amount: number;
  currency: Currency;
}) {
  try {
    return formatSettingsCurrency(amount, currency);
  } catch (error) {
    if (error instanceof MoneyError) return 'Amount unavailable';
    throw error;
  }
}

function PaymentStatus({
  isPaid,
  status,
}: Pick<ReservationRow, 'isPaid' | 'status'>) {
  if (isPaid === true)
    return (
      <Chip size='sm' variant='flat' color='success'>
        Paid
      </Chip>
    );
  if (isPaid === false && status !== 'cancelled')
    return (
      <Chip size='sm' variant='flat' color='warning'>
        Not fully paid
      </Chip>
    );
  return (
    <Chip size='sm' variant='flat'>
      {isPaid === false ? 'Not marked paid' : 'Payment unknown'}
    </Chip>
  );
}

type RecordFields = {
  key: string;
  guest: ReactNode;
  listing: ReactNode;
  status: ReactNode;
  dates: ReactNode;
  dateLabel: string;
  party: ReactNode;
  total: ReactNode;
  payment: ReactNode;
};

function recordFields({
  row,
  currency,
}: {
  row: ReservationRow;
  currency: Currency;
}): RecordFields {
  const Icon = listingTypes[row.type].icon;
  const listing = row.resourceName.trim() || 'Listing name unavailable';
  const guest = row.customerName.trim() || UNAVAILABLE_GUEST_NAME;
  return {
    key: row.type + ':' + row._id,
    guest: (
      <Link
        href={'/guests/' + encodeURIComponent(row.customer)}
        className={`${linkStyle} inline-flex min-h-11 max-w-full items-center gap-2 text-sm font-medium text-foreground @min-[48rem]:min-h-8`}
      >
        <span
          aria-hidden
          className='grid size-8 shrink-0 place-items-center rounded-full border border-default-200 bg-default-100 text-xs text-default-600'
        >
          {getInitials(row.customerName.trim()) || '?'}
        </span>
        <span className='min-w-0 [overflow-wrap:anywhere]'>{guest}</span>
      </Link>
    ),
    listing: (
      <div>
        <span className={`${caption} flex items-center gap-1.5 capitalize`}>
          <Icon size={14} aria-hidden />
          {row.type}
        </span>
        <Link
          className={`${linkStyle} inline-flex min-h-11 max-w-full items-center font-semibold text-primary-600 [overflow-wrap:anywhere] @min-[48rem]:mt-1 @min-[48rem]:min-h-0`}
          href={reservationHref(row.type, row._id)}
        >
          {listing}
        </Link>
      </div>
    ),
    status: (
      <Chip
        className='capitalize'
        size='sm'
        variant='flat'
        color={getStatusColor(row.status)}
      >
        {row.status ? getStatusLabel(row.status) : 'Status unavailable'}
      </Chip>
    ),
    dateLabel: row.type === 'cabin' ? 'Stay dates (UTC)' : 'Date (UTC) & time',
    dates: (
      <div className='space-y-1 [overflow-wrap:anywhere]'>
        <time dateTime={row.date} className='font-medium'>
          {formatBookingStayDate({ date: row.date, style: 'short' })}
        </time>
        <div className={caption}>
          {row.type === 'cabin' ? (
            row.endDate ? (
              <>
                Check-out{' '}
                <time dateTime={row.endDate}>
                  {formatBookingStayDate({ date: row.endDate, style: 'short' })}
                </time>
              </>
            ) : (
              'Checkout unavailable'
            )
          ) : (
            row.time?.trim() || 'Time unavailable'
          )}
        </div>
      </div>
    ),
    party: (
      <span className='inline-flex items-center gap-1.5'>
        <Users aria-hidden size={15} className='text-default-500' />
        {row.partySize}
        <span className='sr-only'> guests</span>
      </span>
    ),
    total: reservationTotal({ amount: row.totalPrice, currency }),
    payment: <PaymentStatus isPaid={row.isPaid} status={row.status} />,
  };
}

function skeletonFields(index: number): RecordFields {
  return {
    key: String(index),
    guest: (
      <div className='flex h-11 items-center gap-2'>
        <OperationsSkeleton className='size-8 shrink-0 rounded-full' />
        <OperationsSkeleton className='h-3 w-20' />
      </div>
    ),
    listing: (
      <div className='space-y-2 py-1'>
        <OperationsSkeleton className='h-3 w-12' />
        <OperationsSkeleton className='h-4 w-32' />
      </div>
    ),
    status: <OperationsSkeleton className='h-6 w-16 rounded-full' />,
    dateLabel: 'Stay dates (UTC)',
    dates: (
      <div className='space-y-2'>
        <OperationsSkeleton className='h-3 w-24' />
        <OperationsSkeleton className='h-3 w-16' />
      </div>
    ),
    party: <OperationsSkeleton className='h-4 w-7' />,
    total: <OperationsSkeleton className='inline-block h-4 w-16' />,
    payment: (
      <OperationsSkeleton className='inline-block h-6 w-20 rounded-full' />
    ),
  };
}

function ReservationCard({ record }: { record: RecordFields }) {
  return (
    <Card
      as='article'
      shadow='none'
      className='min-w-0 border border-default-200'
    >
      <CardBody className='gap-3 p-4'>
        <div className='flex items-start justify-between gap-2'>
          <div className='min-w-0'>{record.guest}</div>
          <div className='shrink-0 pt-2'>
            <span className='sr-only'>Reservation status </span>
            {record.status}
          </div>
        </div>
        {record.listing}
        <div className='flex items-start justify-between gap-3 border-t border-default-200 pt-3 text-sm'>
          <div className='min-w-0'>
            <p className={`${caption} mb-1`}>{record.dateLabel}</p>
            {record.dates}
          </div>
          <div className='shrink-0 text-right'>
            <p className={`${caption} mb-1`}>Party</p>
            {record.party}
          </div>
        </div>
        <div className='flex flex-wrap items-end justify-between gap-2 border-t border-default-200 pt-3'>
          <div className='min-w-0'>
            <p className={caption}>Reservation total</p>
            <div className='text-lg font-semibold tabular-nums [overflow-wrap:anywhere]'>
              {record.total}
            </div>
          </div>
          <div className='text-right'>
            <p className={`${caption} mb-1`}>Payment status</p>
            {record.payment}
          </div>
        </div>
      </CardBody>
    </Card>
  );
}

const columns = [
  ['Date / time', 'w-[18%]'],
  ['Listing', 'w-[22%]'],
  ['Guest', 'w-[21%]'],
  ['Party', 'w-[8%]'],
  ['Status', 'w-[14%]'],
  ['Payment', 'w-[17%] text-right'],
];

export function ReservationRecords({
  rows,
  currency,
}: {
  rows: ReservationRow[] | undefined;
  currency: Currency;
}) {
  const records = rows
    ? rows.map(row => recordFields({ row, currency }))
    : Array.from({ length: 4 }, (_, index) => skeletonFields(index));
  return (
    <div
      aria-hidden={rows ? undefined : true}
      ref={element => {
        // React 18 does not forward the native boolean inert property.
        element?.toggleAttribute('inert', !rows);
      }}
    >
      <div className='grid grid-cols-1 gap-4 @min-[35rem]:grid-cols-2 @min-[48rem]:hidden'>
        {records.map(record => (
          <ReservationCard key={record.key} record={record} />
        ))}
      </div>
      <div className='hidden overflow-hidden rounded-2xl border border-default-200 bg-content1 @min-[48rem]:block'>
        <Table
          aria-label='Reservations'
          layout='fixed'
          removeWrapper
          classNames={{
            table: 'w-full border-collapse text-left text-sm',
            thead: 'bg-default-100 after:hidden',
            th: 'h-auto px-3 py-3 text-xs font-medium text-default-600',
            tr: 'data-[focus-visible=true]:-outline-offset-2',
            td: 'px-3 py-4 data-[focus-visible=true]:-outline-offset-2',
          }}
        >
          <TableHeader>
            {columns.map(([name, width]) => (
              <TableColumn key={name} className={width}>
                {name}
              </TableColumn>
            ))}
          </TableHeader>
          <TableBody items={records}>
            {record => (
              <TableRow
                key={record.key}
                className='border-t border-default-200 hover:bg-default-50'
              >
                <TableCell>{record.dates}</TableCell>
                <TableCell>{record.listing}</TableCell>
                <TableCell>{record.guest}</TableCell>
                <TableCell>{record.party}</TableCell>
                <TableCell>{record.status}</TableCell>
                <TableCell className='text-right'>
                  <p className={caption}>Total</p>
                  <div className='mb-1 font-semibold tabular-nums [overflow-wrap:anywhere]'>
                    {record.total}
                  </div>
                  {record.payment}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
