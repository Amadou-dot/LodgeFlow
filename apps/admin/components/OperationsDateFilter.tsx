import { Button } from '@heroui/button';
import { DatePicker } from '@heroui/date-picker';
import { today, type CalendarDate } from '@internationalized/date';
import { useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import { useId, useRef } from 'react';

export function OperationsDateFilter({
  label,
  value,
  onChange,
  isInvalid,
  descriptionId,
}: {
  label: string;
  value: CalendarDate | null;
  onChange: (value: CalendarDate | null) => void;
  isInvalid: boolean;
  descriptionId: string;
}) {
  const labelId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const reduceMotion = useReducedMotion();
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
          aria-labelledby={labelId}
          aria-describedby={descriptionId}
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
          isDisabled={!value && !isInvalid}
          className='z-10 col-start-2 row-start-1 size-11 text-default-500 disabled:invisible @min-[13rem]/date:row-start-2'
          onPress={() => {
            onChange(null);
            trigger.current?.focus();
          }}
        >
          <X size={15} aria-hidden />
        </Button>
      </div>
    </div>
  );
}
