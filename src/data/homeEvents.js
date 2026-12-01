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
