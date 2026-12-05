const DEFAULT_MEETUP_LENGTH = 60 * 60 * 1000;

export function meetupEndTime(start, end) {
  if (!Number.isFinite(start)) return Infinity;
  return Number.isFinite(end) && end > start ? end : start + DEFAULT_MEETUP_LENGTH;
}

export function updateMeetupNotices(previous, events, uid, now = Date.now()) {
  return Object.fromEntries(events.flatMap((event) => {
    if (event.creatorId === uid || !event.attendeeIds?.includes(uid)) return [];

    const startsAt = event.startsAt?.toMillis();
    if (!Number.isFinite(startsAt)) return [];
    const endsAt = event.endsAt?.toMillis() ?? null;
    const location = event.location?.trim() || '';
    const current = { title: event.title || 'Meetup', startsAt, endsAt, location, notice: null };

    if (Object.hasOwn(previous, event.id)) {
      const before = previous[event.id];
      current.notice = before.notice;
      const ongoing = Math.max(
        meetupEndTime(before.startsAt, before.endsAt),
        meetupEndTime(startsAt, endsAt)
      ) > now;
      const time = startsAt !== before.startsAt || endsAt !== before.endsAt;
      const place = location !== before.location;
      if (ongoing && (time || place)) {
        // Keep the schedule from before the first unread edit. Older notices
        // stored only flags, so their first new edit starts a fresh comparison.
        const original = before.notice?.before || {
          startsAt: before.startsAt,
          endsAt: before.endsAt,
          location: before.location,
        };
        const timeChanged = startsAt !== original.startsAt || endsAt !== original.endsAt;
        const placeChanged = location !== original.location;
        current.notice = timeChanged || placeChanged
          ? { before: original, time: timeChanged, place: placeChanged, changedAt: now }
          : null;
      }
    }

    return [[event.id, current]];
  }));
}
