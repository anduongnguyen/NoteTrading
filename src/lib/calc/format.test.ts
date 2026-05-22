import { describe, expect, test } from 'vitest';
import {
  CURRENCY_CONFIG,
  formatAmount,
  formatDate,
  formatDateTime,
  formatWhileTyping,
  parseAmount,
} from './format';

describe('formatAmount', () => {
  test('USD: 1000 → "1,000.00"', () => {
    expect(formatAmount(1000, CURRENCY_CONFIG.USD)).toBe('1,000.00');
  });
  test('USD: 1234.5 → "1,234.50"', () => {
    expect(formatAmount(1234.5, CURRENCY_CONFIG.USD)).toBe('1,234.50');
  });
  test('EUR: 1000 → "1,000.00" (cùng locale en-US)', () => {
    expect(formatAmount(1000, CURRENCY_CONFIG.EUR)).toBe('1,000.00');
  });
  test('VND: 1000000 → "1.000.000" (locale vi-VN, 0 thập phân)', () => {
    expect(formatAmount(1000000, CURRENCY_CONFIG.VND)).toBe('1.000.000');
  });
  test('0 → "0.00" (USD)', () => {
    expect(formatAmount(0, CURRENCY_CONFIG.USD)).toBe('0.00');
  });
});

describe('parseAmount', () => {
  test.each([
    ['1,000', CURRENCY_CONFIG.USD, 1000],
    ['1,000.50', CURRENCY_CONFIG.USD, 1000.5],
    ['1.000.000', CURRENCY_CONFIG.VND, 1000000], // VND: '.' là phân tách nghìn
    ['10.000', CURRENCY_CONFIG.VND, 10000],
    ['', CURRENCY_CONFIG.USD, null],
    ['abc', CURRENCY_CONFIG.USD, null],
    ['.', CURRENCY_CONFIG.USD, null],
    ['', CURRENCY_CONFIG.VND, null],
  ])('parseAmount(%p, %p.locale) = %p', (input, config, expected) => {
    expect(parseAmount(input, config)).toEqual(expected);
  });
});

describe('formatWhileTyping', () => {
  test('"1000" + USD → "1,000"', () => {
    expect(formatWhileTyping('1000', CURRENCY_CONFIG.USD)).toBe('1,000');
  });
  test('"1000.5" + USD → "1,000.5"', () => {
    expect(formatWhileTyping('1000.5', CURRENCY_CONFIG.USD)).toBe('1,000.5');
  });
  test('"1000." + USD giữ dấu chấm để user gõ tiếp', () => {
    expect(formatWhileTyping('1000.', CURRENCY_CONFIG.USD)).toBe('1,000.');
  });
  test('"1000" + VND → "1.000"', () => {
    expect(formatWhileTyping('1000', CURRENCY_CONFIG.VND)).toBe('1.000');
  });
  test('"10.0000" + VND → "100.000" (append digit, không coi "." là decimal)', () => {
    expect(formatWhileTyping('10.0000', CURRENCY_CONFIG.VND)).toBe('100.000');
  });
  test('"" → ""', () => {
    expect(formatWhileTyping('', CURRENCY_CONFIG.USD)).toBe('');
  });
});

// Sử dụng timestamp noon UTC để ổn định qua các timezone từ UTC-11 đến UTC+11.
describe('formatDate', () => {
  test('format DD/MM/YYYY', () => {
    const ts = Date.UTC(2026, 4, 23, 12, 0, 0);
    expect(formatDate(ts)).toBe('23/05/2026');
  });
});

describe('formatDateTime', () => {
  test('format DD/MM HH:mm', () => {
    const ts = Date.UTC(2026, 4, 23, 12, 30, 0);
    // Phần giờ phụ thuộc timezone — chỉ check format pattern
    expect(formatDateTime(ts)).toMatch(/^23\/05 \d{2}:\d{2}$/);
  });
});
