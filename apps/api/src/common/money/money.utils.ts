import { Prisma } from '@monvella/database';
import { BadRequestException } from '@nestjs/common';

/**
 * Accepts non-negative decimal strings with up to 12 integer digits and 2 decimal places.
 * Matches PostgreSQL DECIMAL(14, 2) precision without allowing scientific notation or floats.
 */
export const MONEY_STRING_REGEX = /^\d{1,12}(\.\d{1,2})?$/;

export const MAX_DECIMAL_VALUE = new Prisma.Decimal('999999999999.99');
export const ZERO_DECIMAL = new Prisma.Decimal('0.00');

export function parseNonNegativeMoney(
  value: string,
  fieldName = 'amount',
): Prisma.Decimal {
  const trimmed = value.trim();
  if (!MONEY_STRING_REGEX.test(trimmed)) {
    throw new BadRequestException(
      `${fieldName} must be a non-negative decimal string with up to 2 decimal places.`,
    );
  }

  const decimal = new Prisma.Decimal(trimmed);
  if (decimal.isNaN() || !decimal.isFinite() || decimal.isNegative()) {
    throw new BadRequestException(`${fieldName} must be a non-negative amount.`);
  }
  if (decimal.greaterThan(MAX_DECIMAL_VALUE)) {
    throw new BadRequestException(
      `${fieldName} exceeds the maximum supported value.`,
    );
  }

  return decimal.toDecimalPlaces(2);
}

export function parsePositiveMoney(
  value: string,
  fieldName = 'amount',
): Prisma.Decimal {
  const decimal = parseNonNegativeMoney(value, fieldName);
  if (!decimal.greaterThan(ZERO_DECIMAL)) {
    throw new BadRequestException(`${fieldName} must be greater than zero.`);
  }
  return decimal;
}

export function formatMoneyDecimal(value: Prisma.Decimal | null | undefined): string {
  if (!value) {
    return '0.00';
  }
  return value.toFixed(2);
}
