import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { daysSinceDate, formatLastMessaged, needsFollowUp } from '../src/utils/sentToday.js';

function localDaysAgo(days, hours = 12, minutes = 0) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hours, minutes, 0, 0);
  return d.toISOString();
}

describe('daysSinceDate (calendar days)', () => {
  test('returns null for empty or invalid input', () => {
    assert.equal(daysSinceDate(null), null);
    assert.equal(daysSinceDate('nope'), null);
  });

  test('returns 0 for earlier today', () => {
    assert.equal(daysSinceDate(localDaysAgo(0, 0, 0)), 0);
  });

  test('treats late yesterday as 1 day ago, whatever the current time', () => {
    assert.equal(daysSinceDate(localDaysAgo(1, 23, 59)), 1);
  });

  test('treats early yesterday as 1 day ago', () => {
    assert.equal(daysSinceDate(localDaysAgo(1, 0, 1)), 1);
  });

  test('counts older dates in calendar days', () => {
    assert.equal(daysSinceDate(localDaysAgo(3, 0, 0)), 3);
    assert.equal(daysSinceDate(localDaysAgo(30, 23, 59)), 30);
  });

  test('never returns a negative number for future dates', () => {
    const tomorrow = new Date(Date.now() + 36 * 60 * 60 * 1000).toISOString();
    assert.equal(daysSinceDate(tomorrow), 0);
  });
});

describe('formatLastMessaged / needsFollowUp regression', () => {
  test('says yesterday instead of "0 days ago" for late-night messages', () => {
    assert.equal(formatLastMessaged(localDaysAgo(1, 23, 59)), 'Last messaged yesterday');
  });

  test('uses the calendar-day count for the follow-up threshold', () => {
    assert.equal(needsFollowUp(localDaysAgo(30, 23, 59)), true);
    assert.equal(needsFollowUp(localDaysAgo(29, 0, 1)), false);
  });
});
