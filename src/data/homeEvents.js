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

export function recommendedEvents(events, block, interests, now, uid) {
  const range = freeBlockRange(block);
  if (!range || !interests.length) return [];

  return availableEvents(events, 'All activities', 'Any time', now, uid).filter(
    (event) =>
      event.visibility === 'public' &&
      event.creatorId !== uid &&
      !event.attendeeIds.includes(uid) &&
      interests.includes(event.activity) &&
      event.startsAt >= range.from &&
      event.startsAt < range.to
  );
}

export function recommendationReason(eventStart, activity, recommendation) {
  const range = recommendation && freeBlockRange(recommendation);
  if (
    !range ||
    !Number.isFinite(Number(eventStart)) ||
    eventStart < range.from ||
    eventStart >= range.to ||
    activity !== recommendation.activity
  ) return '';

  const time = freeBlockTime.format(range.from) + '–' + freeBlockTime.format(range.to);
  return 'Starts during your ' + time + ' free block · Matches your interest in ' + activity;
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
