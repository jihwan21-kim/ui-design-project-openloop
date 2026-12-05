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
        current.notice = {
          time: time || Boolean(before.notice?.time),
          place: place || Boolean(before.notice?.place),
          changedAt: now,
        };
      }
    }

    return [[event.id, current]];
  }));
}
