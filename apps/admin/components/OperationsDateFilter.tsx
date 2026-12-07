import { Button } from '@heroui/button';
import { DatePicker } from '@heroui/date-picker';
import { today, type CalendarDate } from '@internationalized/date';
import { useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import { useId, useLayoutEffect, useRef, useState } from 'react';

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
  const reduceMotion = useReducedMotion();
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
          placeholderValue={today('UTC')}
          disableAnimation={reduceMotion ?? false}
          isInvalid={isInvalid}
          showMonthAndYearPickers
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
