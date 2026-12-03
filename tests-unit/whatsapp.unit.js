import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWhatsAppUrl,
  formatDisplayPhone,
  isValidWhatsAppPhone
} from '../src/utils/whatsapp.js';

describe('buildWhatsAppUrl', () => {
  test('prefixes 10-digit local numbers with the India country code', () => {
    const url = buildWhatsAppUrl('9876543210', 'Hi', 'Asha');
    assert.ok(url.startsWith('https://api.whatsapp.com/send?phone=919876543210&'));
  });

  test('strips spaces, dashes and plus signs from the phone number', () => {
    const url = buildWhatsAppUrl('+91 98765-43210', 'Hi', 'Asha');
    assert.ok(url.includes('phone=919876543210&'));
  });

  test('leaves numbers that already include a country code untouched', () => {
    const url = buildWhatsAppUrl('+1 415 555 0123', 'Hi', 'Sam');
    assert.ok(url.includes('phone=14155550123&'));
  });

  test('replaces every {name} placeholder, case-insensitively', () => {
    const url = buildWhatsAppUrl('9876543210', 'Hi {name}, hello {NAME}', 'Asha');
    assert.ok(url.endsWith('text=Hi%20Asha%2C%20hello%20Asha'));
  });

  test('falls back to "there" when the customer name is missing or blank', () => {
    assert.ok(buildWhatsAppUrl('9876543210', 'Hi {name}', '').endsWith('text=Hi%20there'));
    assert.ok(buildWhatsAppUrl('9876543210', 'Hi {name}', '   ').endsWith('text=Hi%20there'));
    assert.ok(buildWhatsAppUrl('9876543210', 'Hi {name}', undefined).endsWith('text=Hi%20there'));
  });

  test('URL-encodes special characters in the message', () => {
    const url = buildWhatsAppUrl('9876543210', 'Offer & more?', 'Asha');
    assert.ok(url.endsWith('text=Offer%20%26%20more%3F'));
  });

  test('does not throw on missing phone or template', () => {
    assert.doesNotThrow(() => buildWhatsAppUrl(undefined, undefined, undefined));
  });
});

describe('formatDisplayPhone', () => {
  test('returns an empty string for empty input', () => {
    assert.equal(formatDisplayPhone(''), '');
    assert.equal(formatDisplayPhone(null), '');
  });

  test('formats 10-digit numbers as Indian numbers', () => {
    assert.equal(formatDisplayPhone('9876543210'), '+91 9876543210');
  });

  test('collapses 91-prefixed 12-digit numbers to the same format', () => {
    assert.equal(formatDisplayPhone('919876543210'), '+91 9876543210');
  });

  test('keeps other international numbers as +<digits>', () => {
    assert.equal(formatDisplayPhone('14155550123'), '+14155550123');
  });
});

describe('isValidWhatsAppPhone', () => {
  test('accepts a 10-digit local number', () => {
    assert.equal(isValidWhatsAppPhone('98765 43210'), true);
  });

  test('accepts international numbers between 8 and 15 digits', () => {
    assert.equal(isValidWhatsAppPhone('+14155550123'), true);
    assert.equal(isValidWhatsAppPhone('12345678'), true);
  });

  test('rejects numbers that are too short or too long', () => {
    assert.equal(isValidWhatsAppPhone('1234567'), false);
    assert.equal(isValidWhatsAppPhone('1234567890123456'), false);
  });

  test('rejects empty or non-numeric input', () => {
    assert.equal(isValidWhatsAppPhone(''), false);
    assert.equal(isValidWhatsAppPhone('abc'), false);
    assert.equal(isValidWhatsAppPhone(null), false);
  });
});
