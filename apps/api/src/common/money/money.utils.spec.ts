import { Prisma } from '@monvella/database';
import { BadRequestException } from '@nestjs/common';
import { parseStrictTransactionDate } from '../date/date.utils.js';
import {
  formatMoneyDecimal,
  parseNonNegativeMoney,
  parsePositiveMoney,
} from './money.utils.js';

describe('money.utils & date.utils', () => {
  it('parses valid decimal strings with exact precision', () => {
    const a = parsePositiveMoney('0.10');
    const b = parsePositiveMoney('0.2');
    expect(formatMoneyDecimal(a.plus(b))).toBe('0.30');

    expect(formatMoneyDecimal(parseNonNegativeMoney('0'))).toBe('0.00');
    expect(formatMoneyDecimal(parseNonNegativeMoney('123456.78'))).toBe(
      '123456.78',
    );
    expect(formatMoneyDecimal(new Prisma.Decimal('999999999999.99'))).toBe(
      '999999999999.99',
    );
  });

  it('rejects zero, negative, malformed, over-precision, and overflowing amounts', () => {
    expect(() => parsePositiveMoney('0')).toThrow(BadRequestException);
    expect(() => parsePositiveMoney('0.00')).toThrow(BadRequestException);
    expect(() => parseNonNegativeMoney('-1.00')).toThrow(BadRequestException);
    expect(() => parsePositiveMoney('12.345')).toThrow(BadRequestException);
    expect(() => parsePositiveMoney('1e5')).toThrow(BadRequestException);
    expect(() => parsePositiveMoney('abc')).toThrow(BadRequestException);
    expect(() => parsePositiveMoney('1000000000000.00')).toThrow(
      BadRequestException,
    );
  });

  it('accepts valid ISO dates and rejects impossible calendar dates', () => {
    const dateOnly = parseStrictTransactionDate('2026-12-19');
    expect(dateOnly.toISOString()).toBe('2026-12-19T00:00:00.000Z');

    const dateTime = parseStrictTransactionDate('2026-12-19T14:30:00.000Z');
    expect(dateTime.toISOString()).toBe('2026-12-19T14:30:00.000Z');

    expect(() => parseStrictTransactionDate('2026-02-30')).toThrow(
      BadRequestException,
    );
    expect(() => parseStrictTransactionDate('2026-13-01')).toThrow(
      BadRequestException,
    );
    expect(() => parseStrictTransactionDate('not-a-date')).toThrow(
      BadRequestException,
    );
  });
});
