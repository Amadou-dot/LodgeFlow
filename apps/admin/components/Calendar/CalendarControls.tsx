import { Button } from '@heroui/button';
import { DatePicker } from '@heroui/date-picker';
import {
  CalendarDate,
  parseDate,
  toCalendarDate,
  today,
  toZoned,
  type ZonedDateTime,
} from '@internationalized/date';
import { useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useMemo, useState, useSyncExternalStore } from 'react';
import { OperationsSelect } from '@/components/OperationsPage';
import { listingTypes } from '@/components/ReservationFilters';
import type { RosterRow } from '@/lib/calendar-model';
import type { CalendarKind } from '@/types/reservation-calendar';

const ranges = {
  day: 'Day',
  week: 'Week',
  fortnight: '2 weeks',
  month: 'Month',
} as const;
type Range = keyof typeof ranges;
const types = {
  cabins: listingTypes.cabin,
  dining: listingTypes.dining,
  experiences: listingTypes.experience,
};
const dayFilters = {
  occupied: 'Occupied',
  vacant: 'Vacant',
  arrivals: 'Arrivals',
  departures: 'Departures',
  unavailable: 'Unavailable',
  booked: 'With bookings',
  empty: 'No bookings',
  uncapped: 'Uncapped',
};

type Filter = keyof typeof dayFilters;
function filters(kind: CalendarKind): Filter[] {
  if (kind === 'cabins')
    return ['occupied', 'vacant', 'arrivals', 'departures', 'unavailable'];
  return kind === 'dining'
    ? ['booked', 'empty', 'uncapped', 'unavailable']
    : ['booked', 'empty', 'uncapped'];
}

export function matchesFilter({
  row,
  filter,
}: {
  row: RosterRow;
  filter: Filter | '';
}) {
  if (!filter) return true;
  if (filter === 'unavailable') return row.catalog.state === 'disabled';
  if (row.kind === 'cabin') {
    if (filter === 'arrivals' || filter === 'departures')
      return row[filter].length > 0;
    return filter === 'occupied'
      ? row.occupying.length > 0
      : row.occupancy === 'vacant';
  }
  if (filter === 'uncapped')
    return row.kind === 'dining'
      ? row.capacitySource === 'uncapped'
      : row.capacity.state === 'uncapped';
  const used = row.kind === 'dining' ? row.seatsBooked : row.capacity.used;
  return filter === 'booked' ? used > 0 : used === 0;
}

// Leave at least 48rem after the dashboard sidebar and gutters. Mount only
// the active presentation, keeping links out of the other layout's tab order.
const wide = () => window.matchMedia('(min-width: 67rem)');
function subscribe(listener: () => void) {
  const media = wide();
  media.addEventListener('change', listener);
  return () => media.removeEventListener('change', listener);
}

const earliest = new CalendarDate(1, 1, 1);
const latest = new CalendarDate(9999, 12, 31);

function period({ day, range }: { day: CalendarDate; range: Range }) {
  const first = range === 'month' ? day.set({ day: 1 }) : day;
  const length =
    range === 'month'
      ? first.calendar.getDaysInMonth(first)
      : range === 'fortnight'
        ? 14
        : 7;
  // CalendarDate clamps at 9999-12-31. The exclusive API end can be in 10000.
  const last = first.add({ days: length - 1 });
  return {
    day,
    range,
    start: first.toDate('UTC').toISOString(),
    end: new Date(last.toDate('UTC').getTime() + 86_400_000).toISOString(),
  };
}

export function useCalendarControls() {
  // Until hydration, neither the viewport nor the browser's UTC day is known.
  const desktop = useSyncExternalStore<boolean | null>(
    subscribe,
    () => wide().matches,
    () => null
  );
  const [kind, setKind] = useState<CalendarKind>('cabins');
  const [filter, setFilter] = useState<Filter | ''>('');
  const [selection, setSelection] = useState(() =>
    period({ day: today('UTC'), range: 'week' })
  );
  const { day, range, start, end } = selection;
  const timeline = desktop === true && range !== 'day';
  const selectDay = (date: CalendarDate) => {
    const instant = date.toDate('UTC').getTime();
    setSelection(
      instant >= Date.parse(start) && instant < Date.parse(end)
        ? { ...selection, day: date }
        : period({ day: date, range })
    );
  };
  const move = (offset: number) => {
    if (!timeline) return selectDay(day.add({ days: offset }));
    const shift =
      range === 'month'
        ? { months: offset }
        : { days: offset * (range === 'fortnight' ? 14 : 7) };
    const first = parseDate(start.split('T')[0]).add(shift);
    const next = day.add(shift);
    setSelection({
      ...period({ day: first.compare(earliest) < 0 ? earliest : first, range }),
      day: next.compare(earliest) < 0 ? earliest : next,
    });
  };
  return {
    kind,
    filter,
    selection,
    desktop,
    timeline,
    move,
    selectDay,
    setFilter,
    changeKind: (next: CalendarKind) => {
      if (next !== kind) {
        setKind(next);
        setFilter('');
      }
    },
    changeRange: (next: Range) => {
      if (next !== range) setSelection(period({ day, range: next }));
    },
  };
}

const groupStyle = 'inline-flex rounded-xl bg-default-100 p-1 gap-0.5';
const optionStyle =
  'h-11 min-w-0 flex-auto px-1 rounded-lg gap-1.5 text-[13px] text-default-600 aria-pressed:bg-content1 aria-pressed:text-foreground aria-pressed:font-semibold aria-pressed:shadow-small @min-[32rem]:px-3';
export function CalendarControls({
  controls,
}: {
  controls: ReturnType<typeof useCalendarControls>;
}) {
  const {
    kind,
    selection: { day, range },
    desktop,
    timeline,
    move,
    filter,
    selectDay,
  } = controls;
  const reduceMotion = useReducedMotion();
  // Keep Today in UTC and the value stable so HeroUI preserves partial edits.
  const pickerValue = useMemo(() => toZoned(day, 'UTC'), [day]);
  const availableFilters = filters(kind);
  const step = timeline ? range : 'day';
  const atStart =
    step === 'month'
      ? day.set({ day: 1 }).compare(earliest) === 0
      : day.compare(earliest) === 0;
  const atEnd =
    step === 'month'
      ? day.set({ day: 31 }).compare(latest) === 0
      : day.compare(latest) === 0;
  const arrow = (offset: -1 | 1) => (
    <Button
      isIconOnly
      variant='bordered'
      className='size-11 min-w-11 border-1'
      aria-label={`${offset < 0 ? 'Previous' : 'Next'} ${step}`}
      isDisabled={offset < 0 ? atStart : atEnd}
      onPress={() => move(offset)}
    >
      {offset < 0 ? (
        <ChevronLeft size={18} aria-hidden />
      ) : (
        <ChevronRight size={18} aria-hidden />
      )}
    </Button>
  );
  return (
    <div className='space-y-3'>
      <div className='flex flex-wrap justify-between gap-2'>
        <div
          role='group'
          aria-label='Listing type'
          className={groupStyle + ' w-full @min-[32rem]:w-auto'}
        >
          {(Object.keys(types) as CalendarKind[]).map(value => {
            const { label, icon: Icon } = types[value];
            return (
              <Button
                key={value}
                variant='light'
                size='sm'
                className={optionStyle}
                aria-pressed={kind === value}
                onPress={() => controls.changeKind(value)}
              >
                <Icon
                  size={16}
                  aria-hidden
                  className='hidden @min-[32rem]:block'
                />
                {label}
              </Button>
            );
          })}
        </div>
        {desktop && (
          <div role='group' aria-label='Calendar range' className={groupStyle}>
            {(Object.keys(ranges) as Range[]).map(value => (
              <Button
                key={value}
                variant='light'
                size='sm'
                className={optionStyle}
                aria-pressed={range === value}
                onPress={() => controls.changeRange(value)}
              >
                {ranges[value]}
              </Button>
            ))}
          </div>
        )}
      </div>
      <div className='flex flex-wrap items-end gap-2'>
        <div className='flex w-full items-center gap-1 @min-[34rem]:w-auto'>
          {arrow(-1)}
          <DatePicker<ZonedDateTime>
            label='Date (UTC)'
            granularity='day'
            hideTimeZone
            disableAnimation={desktop !== null && reduceMotion === true}
            variant='bordered'
            value={desktop === null ? null : pickerValue}
            size='sm'
            minValue={earliest}
            maxValue={latest}
            onChange={value => {
              if (value) selectDay(toCalendarDate(value));
            }}
            className='min-w-0 flex-1 @min-[34rem]:min-w-48'
            selectorButtonProps={{ 'aria-label': 'Jump to date' }}
            classNames={{
              inputWrapper: 'min-h-12 border-1 bg-content1 pr-3 shadow-none',
              selectorButton: 'size-11 min-w-11',
              popoverContent: 'max-w-[calc(100vw-1rem)]',
            }}
          />
          {arrow(1)}
        </div>
        <Button
          className='h-12 border-1'
          variant='bordered'
          onPress={() => selectDay(today('UTC'))}
        >
          Today
        </Button>
        <OperationsSelect
          label='Day filter'
          value={filter}
          onChange={key =>
            controls.setFilter(
              availableFilters.find(value => value === key) ?? ''
            )
          }
          className='min-w-0 flex-1 @min-[34rem]:ml-auto @min-[34rem]:max-w-52'
          options={[
            { value: '', label: 'All listings' },
            ...availableFilters.map(value => ({
              value,
              label: dayFilters[value],
            })),
          ]}
        />
      </div>
    </div>
  );
}
