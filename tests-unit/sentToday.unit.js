import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  getTodayKey,
  isDateToday,
  isDateThisMonth,
  formatLastMessaged,
  needsFollowUp,
  getSentToday,
  getSentTodayIds,
  markCustomerSentToday,
  unmarkCustomerSentToday,
  clearSentToday
} from '../src/utils/sentToday.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

let store;

function installLocalStorage() {
  store = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    writable: true,
    value: {
      getItem: (key) => (store.has(key) ? store.get(key) : null),
      setItem: (key, value) => store.set(key, String(value)),
      removeItem: (key) => store.delete(key),
      clear: () => store.clear()
    }
  });
}

beforeEach(installLocalStorage);

describe('date helpers', () => {
  test('isDateToday handles now, older dates, and bad input', () => {
    assert.equal(isDateToday(new Date().toISOString()), true);
    assert.equal(isDateToday(new Date(Date.now() - 2 * DAY_MS).toISOString()), false);
    assert.equal(isDateToday(null), false);
    assert.equal(isDateToday('not-a-date'), false);
  });

  test('isDateThisMonth handles now, far-past dates, and bad input', () => {
    assert.equal(isDateThisMonth(new Date().toISOString()), true);
    assert.equal(isDateThisMonth(new Date(Date.now() - 400 * DAY_MS).toISOString()), false);
    assert.equal(isDateThisMonth(undefined), false);
    assert.equal(isDateThisMonth('nope'), false);
  });

  test('getTodayKey returns a YYYY-MM-DD string', () => {
    assert.match(getTodayKey(), /^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('formatLastMessaged', () => {
  test('reports never messaged for empty or invalid values', () => {
    assert.equal(formatLastMessaged(null), 'Never messaged');
    assert.equal(formatLastMessaged(''), 'Never messaged');
    assert.equal(formatLastMessaged('garbage'), 'Never messaged');
  });

  test('reports messaged today for a current timestamp', () => {
    assert.equal(formatLastMessaged(new Date().toISOString()), 'Messaged today');
  });

  test('reports the number of days for older timestamps', () => {
    const threeDaysAgo = new Date(Date.now() - 3 * DAY_MS - HOUR_MS).toISOString();
    assert.equal(formatLastMessaged(threeDaysAgo), 'Last messaged 3 days ago');
  });
});

describe('needsFollowUp', () => {
  test('flags customers who were never messaged', () => {
    assert.equal(needsFollowUp(null), true);
  });

  test('does not flag customers messaged recently', () => {
    assert.equal(needsFollowUp(new Date().toISOString()), false);
  });

  test('flags customers past the default 30-day threshold', () => {
    assert.equal(needsFollowUp(new Date(Date.now() - 45 * DAY_MS).toISOString()), true);
  });

  test('respects a custom threshold', () => {
    const tenDaysAgo = new Date(Date.now() - 10 * DAY_MS - HOUR_MS).toISOString();
    assert.equal(needsFollowUp(tenDaysAgo, 7), true);
    assert.equal(needsFollowUp(tenDaysAgo, 14), false);
  });
});

describe('sent-today storage', () => {
  const customer = { id: 'c1', name: 'Asha', phone: '9876543210' };

  test('starts empty', () => {
    assert.deepEqual(getSentToday('u1'), []);
    assert.equal(getSentTodayIds('u1').size, 0);
  });

  test('records a customer with a trimmed message preview', () => {
    const longMessage = 'x'.repeat(500);
    const result = markCustomerSentToday('u1', customer, longMessage);
    assert.equal(result.length, 1);
    assert.equal(result[0].id, 'c1');
    assert.equal(result[0].name, 'Asha');
    assert.equal(result[0].messagePreview.length, 120);
    assert.deepEqual(getSentToday('u1'), result);
  });

  test('re-marking a customer replaces the entry and moves it to the front', () => {
    markCustomerSentToday('u1', customer, 'first');
    markCustomerSentToday('u1', { id: 'c2', name: 'Ravi' }, 'second');
    const result = markCustomerSentToday('u1', customer, 'third');
    assert.deepEqual(result.map((item) => item.id), ['c1', 'c2']);
    assert.equal(result[0].messagePreview, 'third');
  });

  test('ignores customers without an id', () => {
    const result = markCustomerSentToday('u1', { name: 'No Id' }, 'hi');
    assert.deepEqual(result, []);
    assert.deepEqual(getSentToday('u1'), []);
  });

  test('unmark removes only the given customer', () => {
    markCustomerSentToday('u1', customer);
    markCustomerSentToday('u1', { id: 'c2', name: 'Ravi' });
    const result = unmarkCustomerSentToday('u1', 'c1');
    assert.deepEqual(result.map((item) => item.id), ['c2']);
    assert.deepEqual([...getSentTodayIds('u1')], ['c2']);
  });

  test('clear removes everything for that user only', () => {
    markCustomerSentToday('u1', customer);
    markCustomerSentToday('u2', customer);
    assert.deepEqual(clearSentToday('u1'), []);
    assert.deepEqual(getSentToday('u1'), []);
    assert.equal(getSentToday('u2').length, 1);
  });

  test('keeps each user\'s list separate', () => {
    markCustomerSentToday('u1', customer);
    assert.equal(getSentToday('u2').length, 0);
  });

  test('recovers from corrupted or non-array storage values', () => {
    const key = `growthdesk_sent_u1_${getTodayKey()}`;
    store.set(key, '{not valid json');
    assert.deepEqual(getSentToday('u1'), []);
    store.set(key, JSON.stringify({ id: 'c1' }));
    assert.deepEqual(getSentToday('u1'), []);
  });
});
