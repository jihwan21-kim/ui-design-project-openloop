export function dateValue(date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

export function readDate(text) {
  if (!text || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
  const date = new Date(text + 'T12:00:00');
  return dateValue(date) === text ? date : null;
}

export function weekDays(anchor) {
  const monday = anchor.getDate() - ((anchor.getDay() + 6) % 7);
  return Array.from(
    { length: 7 },
    (_, i) => new Date(anchor.getFullYear(), anchor.getMonth(), monday + i, 12)
  );
}

export function inPeriod(event, now, period) {
  const past = (event.end || event.start) <= now;
  return period === 'past' ? past : !past;
}

export function personalEvents(records, uid) {
  return records
    .flatMap((record) => {
      const guests = Array.isArray(record.attendeeIds)
        ? record.attendeeIds
        : [];
      const hosting = record.creatorId === uid;
      const start = record.startsAt?.toDate?.();
      if (
        (!hosting && !guests.includes(uid)) ||
        !start ||
        !Number.isFinite(start.getTime())
      )
        return [];
      return [{ ...record, start, end: record.endsAt?.toDate?.(), hosting }];
    })
    .sort((a, b) => a.start - b.start || a.id.localeCompare(b.id));
}
