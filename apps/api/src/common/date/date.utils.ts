import { BadRequestException } from '@nestjs/common';

const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_DATETIME_REGEX =
  /^(\d{4})-(\d{2})-(\d{2})T\d{2}:\d{2}(:\d{2}(\.\d{1,9})?)?(Z|[+-]\d{2}:\d{2})$/;

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const candidate = new Date(Date.UTC(year, month - 1, day));
  return (
    candidate.getUTCFullYear() === year &&
    candidate.getUTCMonth() === month - 1 &&
    candidate.getUTCDate() === day
  );
}

/**
 * Parses an ISO-8601 date (`YYYY-MM-DD`) or timestamp string strictly, rejecting
 * impossible calendar dates such as `2026-02-30` that JS `Date` silently normalizes.
 */
export function parseStrictTransactionDate(value: string): Date {
  const trimmed = value.trim();

  const dateOnlyMatch = DATE_ONLY_REGEX.exec(trimmed);
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const day = Number(dateOnlyMatch[3]);
    if (!isValidCalendarDate(year, month, day)) {
      throw new BadRequestException('occurredAt must be a valid calendar date.');
    }
    return new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
  }

  const dateTimeMatch = ISO_DATETIME_REGEX.exec(trimmed);
  if (!dateTimeMatch) {
    throw new BadRequestException(
      'occurredAt must be a valid ISO-8601 date or date-time string.',
    );
  }

  const year = Number(dateTimeMatch[1]);
  const month = Number(dateTimeMatch[2]);
  const day = Number(dateTimeMatch[3]);
  if (!isValidCalendarDate(year, month, day)) {
    throw new BadRequestException('occurredAt must be a valid calendar date.');
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestException('occurredAt must be a valid date-time.');
  }

  return parsed;
}
