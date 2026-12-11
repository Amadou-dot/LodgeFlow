'use client';

import type { ReactNode, SyntheticEvent } from 'react';
import { Card, CardBody } from '@heroui/card';
import { Pagination } from '@heroui/pagination';
import { Select, SelectItem } from '@heroui/select';
import { Spinner } from '@heroui/spinner';

export function OperationsPage({
  title,
  description,
  action,
  width = 'container',
  children,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  width?: 'container' | 'full';
  children: ReactNode;
}) {
  return (
    <section
      className={`${width === 'full' ? 'w-full' : 'container'} mx-auto min-w-0 pb-8`}
    >
      <header className='mb-6 flex flex-wrap items-start justify-between gap-x-3 gap-y-3 sm:items-center'>
        <div className='min-w-0 flex-[1_1_10rem]'>
          <h1 className='text-2xl font-bold tracking-tight sm:text-3xl'>
            {title}
          </h1>
          <p className='mt-1 text-sm leading-relaxed text-default-600'>
            {description}
          </p>
        </div>
        {action}
      </header>
      <div className='space-y-6'>{children}</div>
    </section>
  );
}

export function OperationsSelect({
  label,
  value,
  onChange,
  options,
  isDisabled,
  className,
  labelPlacement,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  isDisabled?: boolean;
  className?: string;
  labelPlacement?: 'outside';
}) {
  return (
    <Select
      label={label}
      aria-label={label}
      size='sm'
      variant='bordered'
      className={className}
      labelPlacement={labelPlacement}
      classNames={
        labelPlacement && {
          trigger: 'min-h-11 rounded-xl border-1 bg-content1 shadow-none',
          label: 'text-sm font-medium',
          value: 'text-sm',
        }
      }
      selectedKeys={[value || '__all__']}
      isDisabled={isDisabled}
      disallowEmptySelection
      onSelectionChange={keys => {
        const selected = Array.from(keys)[0];
        if (selected !== undefined)
          onChange(selected === '__all__' ? '' : String(selected));
      }}
    >
      {options.map(option => (
        <SelectItem key={option.value || '__all__'}>{option.label}</SelectItem>
      ))}
    </Select>
  );
}

export function OperationsSkeleton({ className }: { className: string }) {
  return (
    <span
      aria-hidden
      className={`block max-w-full rounded bg-default-200 motion-safe:animate-pulse ${className}`}
    />
  );
}

export function OperationsLoading({ label }: { label: string }) {
  return (
    <Card>
      <CardBody className='items-center justify-center py-16'>
        <Spinner label={label} />
      </CardBody>
    </Card>
  );
}

export function OperationsError({ message }: { message: string }) {
  return message ? (
    <Card className='bg-danger-50 border border-danger-200'>
      <CardBody>
        <p role='alert' className='text-danger'>
          {message}
        </p>
      </CardBody>
    </Card>
  ) : null;
}

export function OperationsPagination({
  page,
  total,
  loading,
  onChange,
}: {
  page: number;
  total: number;
  loading: boolean;
  onChange: (page: number) => void;
}) {
  // HeroUI disables pointer events on the pager, but its items still accept
  // keyboard and assistive clicks. Keep the focused control in the tab order.
  const blockActivation = (event: SyntheticEvent) => {
    event.preventDefault();
    event.stopPropagation();
  };
  return (
    <div className='flex flex-col items-center gap-3 sm:flex-row sm:flex-wrap sm:justify-between'>
      <span className='text-sm text-default-500'>
        Page {page} of {Math.max(1, Math.ceil(total / 25))}
      </span>
      <Pagination
        disableCursorAnimation
        classNames={{
          base: 'max-w-full',
          wrapper: 'flex-wrap justify-center',
          item: 'min-h-11 min-w-11 sm:min-h-9 sm:min-w-9',
          prev: 'min-h-11 min-w-11 sm:min-h-9 sm:min-w-9',
          next: 'min-h-11 min-w-11 sm:min-h-9 sm:min-w-9',
        }}
        showControls
        page={page}
        total={Math.max(1, Math.ceil(total / 25))}
        isDisabled={loading}
        aria-disabled={loading || undefined}
        onClickCapture={loading ? blockActivation : undefined}
        onKeyDownCapture={event => {
          if (loading && (event.key === 'Enter' || event.key === ' '))
            blockActivation(event);
        }}
        onChange={onChange}
      />
    </div>
  );
}
