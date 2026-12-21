export const MONEY_INPUT_REGEX = /^\d{1,12}(\.\d{1,2})?$/;

/**
 * Parses a decimal string (e.g. "1234.56" or "-50.00") into exact BigInt minor units
 * (paisa/cents) without using JavaScript floating-point arithmetic.
 */
export function parseToMinorUnits(value: string): bigint | null {
  const trimmed = value.trim();
  const match = /^(-)?(\d+)(?:\.(\d{1,2}))?$/.exec(trimmed);
  if (!match) {
    return null;
  }

  const isNegative = match[1] === '-';
  const integerPart = match[2];
  const fractionPart = (match[3] ?? '').padEnd(2, '0');
  const magnitude = BigInt(`${integerPart}${fractionPart}`);
  return isNegative ? -magnitude : magnitude;
}

/**
 * Adds a collection of decimal strings using exact BigInt minor units.
 */
export function sumMoneyStrings(values: string[]): string {
  let total = 0n;
  for (const value of values) {
    const minor = parseToMinorUnits(value);
    if (minor !== null) {
      total += minor;
    }
  }
  return formatMinorUnitsRaw(total);
}

export function formatMinorUnitsRaw(minorUnits: bigint): string {
  const isNegative = minorUnits < 0n;
  const abs = isNegative ? -minorUnits : minorUnits;
  const whole = abs / 100n;
  const frac = (abs % 100n).toString().padStart(2, '0');
  return `${isNegative ? '-' : ''}${whole.toString()}.${frac}`;
}

function addThousandsSeparators(integerPart: string): string {
  let result = '';
  let count = 0;
  for (let i = integerPart.length - 1; i >= 0; i -= 1) {
    if (count > 0 && count % 3 === 0) {
      result = `,${result}`;
    }
    result = `${integerPart[i]}${result}`;
    count += 1;
  }
  return result;
}

/**
 * Formats a decimal monetary string (e.g. "16300.50") for display without floats.
 * Omits `.00` when `hideZeroDecimals` is true.
 */
export function formatMoney(
  value: string,
  currency = 'NPR',
  options?: { hideZeroDecimals?: boolean; sign?: '+' | '-' | 'auto' },
): string {
  const minor = parseToMinorUnits(value);
  if (minor === null) {
    return `${currency} ${value}`;
  }

  const isNegative = minor < 0n;
  const abs = isNegative ? -minor : minor;
  const whole = addThousandsSeparators((abs / 100n).toString());
  const frac = (abs % 100n).toString().padStart(2, '0');
  const decimals =
    options?.hideZeroDecimals && frac === '00' ? '' : `.${frac}`;

  let prefix = '';
  if (options?.sign === '+') {
    prefix = '+ ';
  } else if (options?.sign === '-') {
    prefix = '- ';
  } else if (isNegative) {
    prefix = '-';
  }

  return `${prefix}${currency} ${whole}${decimals}`;
}

export function normalizeMoneyInput(input: string): string {
  const trimmed = input.trim().replaceAll(',', '');
  return trimmed;
}
