import assert from 'node:assert/strict';
import test from 'node:test';
import { recommendedEvents, recommendationReason, recommendationSchedule } from '../src/data/homeEvents.js';
import { updateMeetupNotices } from '../src/data/meetupUpdates.js';

const block = { date: '2030-03-15', start: '12:00', end: '13:00', activity: 'Lunch' };
const at = (time) => new Date(block.date + 'T' + time);
const now = at('09:00');

function lunch(title, start, end) {
  return {
    title, startsAt: at(start), endsAt: end && at(end), activity: 'Lunch',
    creatorId: 'host', visibility: 'public', attendeeIds: ['host'], capacity: 4,
  };
}

test('recommend whole meetups first, then starts with an unknown end', () => {
  const open = lunch('Open-ended', '12:05');
  const fit = lunch('Fits exactly', '12:00', '13:00');
  const later = lunch('Short lunch', '12:30', '12:45');
  const overflow = lunch('Runs late', '12:50', '13:01');
  const events = [open, overflow, later, fit, lunch('Too early', '11:59', '12:15'), lunch('At cutoff', '13:00')];
  assert.deepEqual(recommendedEvents(events, block, ['Lunch'], now, 'guest'), [fit, later, open]);
  assert.match(recommendationSchedule(open, now), /End time not set/);
  assert.match(recommendationReason(open.startsAt, open.endsAt, 'Lunch', block), /End time not set/);
  assert.equal(recommendationReason(overflow.startsAt, overflow.endsAt, 'Lunch', block), '');
});

function guestEvent(start, end, location) {
  return {
    id: 'meetup', title: 'Lunch', creatorId: 'host', attendeeIds: ['host', 'guest'],
    startsAt: { toMillis: () => +at(start) },
    endsAt: end && { toMillis: () => +at(end) }, location,
  };
}

test('an unread change retains the original schedule through reloads, further edits and a reversal', () => {
  const original = guestEvent('12:00', null, 'Butler');
  const updated = guestEvent('12:30', '13:00', 'Diana');
  const snapshot = (history, event) => updateMeetupNotices(history, [event], 'guest', +now);
  let history = snapshot({}, original);
  assert.equal(history.meetup.notice, null);
  history = snapshot(history, updated);
  assert.deepEqual(history.meetup.notice.before, { startsAt: +at('12:00'), endsAt: null, location: 'Butler' });
  const reloaded = snapshot(JSON.parse(JSON.stringify(history)), updated);
  assert.deepEqual(history, reloaded);
  const moved = snapshot(reloaded, guestEvent('12:45', null, 'Butler')).meetup;
  assert.equal(moved.notice.before.startsAt, +at('12:00'));
  assert.equal(moved.startsAt, +at('12:45'));
  assert.equal(moved.notice.place, false);
  assert.equal(snapshot({ meetup: moved }, original).meetup.notice, null);
});

test('a legacy notice can be read, and a dismissed notice starts a new comparison', () => {
  const updated = guestEvent('12:30', null, 'Diana');
  const observed = updateMeetupNotices({}, [updated], 'guest', +now);
  const legacy = { time: true, place: false, changedAt: +now };
  observed.meetup.notice = legacy;
  assert.deepEqual(updateMeetupNotices(observed, [updated], 'guest', +now).meetup.notice, legacy);
  observed.meetup.notice = null;
  const history = updateMeetupNotices(observed, [guestEvent('12:30', null, 'Butler')], 'guest', +now);
  assert.equal(history.meetup.notice.before.location, 'Diana');
  assert.equal(history.meetup.notice.time, false);
});
