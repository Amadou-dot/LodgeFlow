import { Button } from '@heroui/button';
import { parseDate } from '@internationalized/date';
import { OperationsDateFilter } from './OperationsDateFilter';
import { House, Layers, Mountain, Utensils, X } from 'lucide-react';
import { useId, useMemo } from 'react';
import { OperationsSelect } from '@/components/OperationsPage';
import { LIFECYCLES, RESERVATION_TYPES } from '@/lib/reservation-options';

export const listingTypes = {
  cabin: { label: 'Cabins', icon: House },
  dining: { label: 'Dining', icon: Utensils },
  experience: { label: 'Experiences', icon: Mountain },
};

export const emptyReservationFilters = {
  type: '',
  lifecycle: '',
  resourceId: '',
  from: '',
  to: '',
};
type Filters = typeof emptyReservationFilters;

// For a timestamp with an explicit zone, the picker can show its UTC day.
// Unzoned and out-of-range link values stay with the server's date reader.
function calendarDay(value: string) {
  if (!value) return null;
  try {
    const day = /(?:z|[+-]\d{2}:?\d{2})$/i.test(value)
      ? new Date(value).toISOString().split('T')[0]
      : value;
    const parsed = parseDate(day);
    // CalendarDate constrains year zero to 0001. Keep such bounds as link text.
    return parsed.toString() === day ? parsed : null;
  } catch {
    return null;
  }
}

type DateError = { field: 'from' | 'to'; message: string };

export function reservationDateError({ from, to }: Filters): DateError | null {
  if (
    from &&
    to &&
    from >= to &&
    calendarDay(from)?.toString() === from &&
    calendarDay(to)?.toString() === to
  )
    return {
      field: 'to',
      message:
        'Before must be later than From. You can also clear either date.',
    };
  return null;
}

export function ReservationFilters({
  filters,
  onChange,
  onClear,
  dateResetKey,
  invalidDate,
}: {
  filters: Filters;
  onChange: (changes: Partial<Filters>) => void;
  onClear: () => void;
  dateResetKey: number;
  invalidDate: DateError | null;
}) {
  const descriptionId = useId();
  const errorId = useId();
  // HeroUI resets in-progress keyboard entry when its value identity changes.
  const days = {
    from: useMemo(() => calendarDay(filters.from), [filters.from]),
    to: useMemo(() => calendarDay(filters.to), [filters.to]),
  };
  const types = [
    { value: '', label: 'All types', icon: Layers },
    ...RESERVATION_TYPES.map(value => ({ value, ...listingTypes[value] })),
  ];
  return (
    <section aria-label='Filter reservations' className='space-y-4'>
      <div
        role='group'
        aria-label='Reservation type'
        className='inline-flex w-full gap-0.5 rounded-xl bg-default-100 p-1 @min-[32rem]:w-auto'
      >
        {types.map(({ value, label, icon: Icon }) => (
          <Button
            key={value}
            aria-pressed={filters.type === value}
            size='sm'
            variant='light'
            className='h-11 min-w-0 flex-auto gap-1.5 rounded-lg px-1 text-[13px] text-default-600 aria-pressed:bg-content1 aria-pressed:font-semibold aria-pressed:text-foreground aria-pressed:shadow-small @min-[32rem]:px-4'
            onPress={() => onChange({ type: value })}
          >
            <Icon aria-hidden size={16} className='hidden @min-[32rem]:block' />
            {label}
          </Button>
        ))}
      </div>
      <div className='grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 @min-[44rem]:grid-cols-[repeat(3,minmax(0,1fr))_auto] @min-[44rem]:items-end'>
        <div className='col-span-full grid grid-cols-1 items-end gap-x-4 gap-y-1 @min-[21rem]:grid-cols-2 @min-[44rem]:col-span-3 @min-[44rem]:grid-cols-3'>
          <OperationsSelect
            className='col-span-full @min-[44rem]:col-span-1'
            label='Status group'
            labelPlacement='outside'
            value={filters.lifecycle}
            onChange={lifecycle => onChange({ lifecycle })}
            options={[
              { value: '', label: 'All statuses' },
              ...LIFECYCLES.map(value => ({
                value,
                label:
                  value.charAt(0).toUpperCase() +
                  value.slice(1).replace('_', ' '),
              })),
            ]}
          />
          {(['from', 'to'] as const).map(key => (
            <OperationsDateFilter
              key={key + dateResetKey}
              label={key === 'from' ? 'From' : 'Before'}
              value={days[key]}
              linkedBound={
                filters[key] !== days[key]?.toString()
                  ? filters[key]
                  : undefined
              }
              onChange={day => {
                const value = day?.toString() ?? '';
                if (value !== filters[key]) onChange({ [key]: value });
              }}
              isInvalid={invalidDate?.field === key}
              descriptionId={
                invalidDate?.field === key ? errorId : descriptionId
              }
            />
          ))}
        </div>
        <p
          id={descriptionId}
          className='pt-1 text-xs leading-relaxed text-default-600 @min-[44rem]:col-span-full @min-[44rem]:row-start-2'
        >
          From includes the day. Before excludes it. Dates use UTC. Cabins
          filter by check-in.
        </p>
        <Button
          variant='light'
          size='sm'
          className='min-h-11 text-default-600 @min-[44rem]:col-start-4 @min-[44rem]:row-start-1'
          onPress={onClear}
        >
          Clear filters
        </Button>
      </div>
      {invalidDate && (
        <p id={errorId} role='alert' className='text-sm text-danger'>
          {invalidDate.message}
        </p>
      )}
      {filters.resourceId && (
        <Button
          color='primary'
          variant='flat'
          size='sm'
          className='min-h-11'
          endContent={<X aria-hidden size={14} />}
          aria-label='Clear selected listing filter'
          onPress={() => onChange({ resourceId: '' })}
        >
          Selected listing
        </Button>
      )}
    </section>
  );
}
