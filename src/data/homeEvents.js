export const activities = [
  'Studying',
  'Walk between classes',
  'Lunch',
  'Coffee',
  'Library',
  'Campus errands',
];

export function inTimeRange(start, filter, now) {
  const midnight = new Date(now);
  midnight.setHours(0, 0, 0, 0);
  const end = new Date(midnight);
  if (filter === 'Any time') return true;
  if (filter === 'This week') {
    end.setDate(end.getDate() + 7 - ((end.getDay() + 6) % 7));
    return start >= midnight && start < end;
  }
  if (filter === 'Tomorrow') midnight.setDate(midnight.getDate() + 1);
  end.setTime(midnight.getTime());
  end.setDate(end.getDate() + 1);
  return start >= midnight && start < end;
}

export function availableEvents(events, activity, time, now, uid) {
  return events
    .filter(
      (event) =>
        event.startsAt > now &&
        (event.attendeeIds.length < event.capacity ||
          event.attendeeIds.includes(uid)) &&
        (activity === 'All activities' || event.activity === activity) &&
        inTimeRange(event.startsAt, time, now)
    )
    .sort((a, b) => a.startsAt - b.startsAt);
}

const freeBlockTime = new Intl.DateTimeFormat(undefined, {
  hour: 'numeric',
  minute: '2-digit',
});

export function freeBlockRange({ date, start, end }) {
  if (!date || !start || !end) return null;

  const from = Date.parse(date + 'T' + start);
  const to = Date.parse(date + 'T' + end);
  return Number.isFinite(from) && Number.isFinite(to) && from < to
    ? { from, to }
    : null;
}

function fitsFreeBlock(start, end, range) {
  return start != null && start >= range.from && start < range.to &&
    (end == null || (end > start && end <= range.to));
}

export function recommendedEvents(events, block, interests, now, uid) {
  const range = freeBlockRange(block);
  if (!range || !interests.length) return [];

  // Keep chronological order within each group, with confirmed fits first.
  return availableEvents(events, 'All activities', 'Any time', now, uid).filter(
    (event) =>
      event.visibility === 'public' &&
      event.creatorId !== uid &&
      !event.attendeeIds.includes(uid) &&
      interests.includes(event.activity) &&
      fitsFreeBlock(event.startsAt, event.endsAt, range)
  ).sort((a, b) => Number(!a.endsAt) - Number(!b.endsAt));
}

export function recommendationReason(eventStart, eventEnd, activity, recommendation) {
  const range = recommendation && freeBlockRange(recommendation);
  if (
    !range ||
    !fitsFreeBlock(eventStart, eventEnd, range) ||
    activity !== recommendation.activity
  ) return '';

  const time = freeBlockTime.format(range.from) + '–' + freeBlockTime.format(range.to);
  const fit = eventEnd
    ? 'Fits your ' + time + ' free block'
    : 'Starts during your ' + time + ' free block · End time not set';
  return fit + ' · Matches your interest in ' + activity;
}

export function formatStart(start, now) {
  let day = start.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
  if (inTimeRange(start, 'Today', now)) day = 'Today';
  if (inTimeRange(start, 'Tomorrow', now)) day = 'Tomorrow';
  return (
    day +
    ' · ' +
    start.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  );
}

export function recommendationSchedule(event, now) {
  const start = formatStart(event.startsAt, now);
  return event.endsAt ? start + ' – ' + freeBlockTime.format(event.endsAt) : start + ' · End time not set';
}
