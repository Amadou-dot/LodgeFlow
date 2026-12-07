import { Button } from '@heroui/button';
import { DatePicker } from '@heroui/date-picker';
import { CalendarDate, today } from '@internationalized/date';
import { useIsSSR } from '@react-aria/ssr';
import { useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import { useCallback, useId, useLayoutEffect, useRef, useState } from 'react';

const firstCalendarDay = new CalendarDate(1, 1, 1);
// HeroUI enumerates its year list by adding one year. CalendarDate stops at 9999.
const lastScrollableYear = 9998;

function firstYearInList(year: number) {
  if (year >= 1900 && year <= 2099) return 1900;
  return Math.max(1, Math.min(year - 100, lastScrollableYear - 199));
}

export function OperationsDateFilter({
  label,
  value,
  linkedBound,
  onChange,
  isInvalid,
  descriptionId,
}: {
  label: string;
  value: CalendarDate | null;
  linkedBound?: string;
  onChange: (value: CalendarDate | null) => void;
  isInvalid: boolean;
  descriptionId: string;
}) {
  const labelId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const [resetKey, setResetKey] = useState(0);
  const [focusedYear, setFocusedYear] = useState<number | null>(null);
  const [yearListStart, setYearListStart] = useState<number | null>(null);
  const mountedCalendars = useRef(new WeakSet<HTMLDivElement>());
  const placeholder = today('UTC');
  const year = focusedYear ?? value?.year ?? placeholder.year;
  const calendarRef = useCallback((node: HTMLDivElement | null) => {
    // HeroUI reattaches the ref on renders. Reset only for a new popup.
    if (!node || mountedCalendars.current.has(node)) return;
    mountedCalendars.current.add(node);
    setFocusedYear(null);
    setYearListStart(null);
  }, []);
  const reduceMotion = useReducedMotion();
  const isSSR = useIsSSR();
  useLayoutEffect(() => {
    if (resetKey) trigger.current?.focus();
  }, [resetKey]);
  return (
    <div className='@container/date min-w-0'>
      <div className='grid grid-cols-[minmax(0,1fr)_auto] items-center'>
        <span
          id={labelId}
          className='col-start-1 row-start-1 py-1.5 text-sm font-medium'
        >
          {label}
        </span>
        <DatePicker<CalendarDate>
          key={resetKey}
          aria-labelledby={labelId}
          aria-describedby={
            linkedBound
              ? descriptionId + ' ' + labelId + '-bound'
              : descriptionId
          }
          variant='bordered'
          value={value}
          onChange={onChange}
          placeholderValue={placeholder}
          disableAnimation={!isSSR && reduceMotion === true}
          isInvalid={isInvalid}
          showMonthAndYearPickers={year <= lastScrollableYear}
          calendarProps={{
            ref: calendarRef,
            onFocusChange: day => setFocusedYear(day.year),
            // The day grid can browse the whole supported range. Only the
            // expanded year list needs a bounded set of choices.
            onHeaderExpandedChange: expanded =>
              setYearListStart(expanded ? firstYearInList(year) : null),
            minValue: yearListStart
              ? new CalendarDate(yearListStart, 1, 1)
              : firstCalendarDay,
            maxValue: yearListStart
              ? new CalendarDate(yearListStart + 199, 12, 31)
              : null,
          }}
          className='col-span-2 col-start-1 row-start-2'
          selectorButtonProps={{
            ref: trigger,
            'aria-label': `Open ${label} calendar`,
          }}
          classNames={{
            inputWrapper:
              'min-h-11 border-1 bg-content1 pr-0.5 shadow-none @min-[13rem]/date:pr-11',
            selectorButton: 'size-11 min-w-11',
            popoverContent: 'max-w-[calc(100vw-1rem)]',
          }}
        />
        <Button
          isIconOnly
          size='sm'
          variant='light'
          aria-label={`Clear ${label} date`}
          className='z-10 col-start-2 row-start-1 size-11 text-default-500 @min-[13rem]/date:row-start-2'
          onPress={() => {
            onChange(null);
            // A partly entered field has no committed value to reset.
            setResetKey(key => key + 1);
          }}
        >
          <X size={15} aria-hidden />
        </Button>
        {linkedBound && (
          <p
            id={labelId + '-bound'}
            className='col-span-2 break-all text-xs text-default-600'
          >
            Value from link <span>{linkedBound}</span>
          </p>
        )}
      </div>
    </div>
  );
}
