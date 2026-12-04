export const activities = ["Lunch", "Coffee", "Walk between classes", "Studying", "Library", "Campus errands"];
export const purposes = ["Casual company", "Make new friends", "Study together", "Networking"];
export function localDateTime(date) {
  if (!date) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
export function eventForm(event, purpose) {
  return {
    title: event.title || "", description: event.description || "", location: event.location || "",
    activity: event.activity || "", purpose: purpose || "", sharePurpose: Boolean(event.publicPurpose),
    start: localDateTime(event.startsAt?.toDate()), end: localDateTime(event.endsAt?.toDate()),
    capacity: String(event.capacity || ""),
  };
}
export function validate(form, seats, originalStart) {
  if (![form.title, form.location].every(value => value?.trim())) return "Enter a title and location.";
  if (!activities.includes(form.activity) || !purposes.includes(form.purpose)) return "Choose an activity and purpose.";
  if (form.description.length > 160) return "Keep the description within 160 characters.";
  const start = new Date(form.start).getTime();
  if (!Number.isFinite(start) || (form.start !== originalStart && start <= Date.now())) return "Choose a future start time.";
  if (form.end && !(new Date(form.end).getTime() > start)) return "The end time must be after the start.";
  const capacity = Number(form.capacity);
  if (!Number.isSafeInteger(capacity) || capacity < 1) return "Enter a positive whole number for capacity.";
  if (capacity < seats) return "Capacity must cover everyone already attending.";
  return "";
}

const calendarEncoding = new TextEncoder();

function calendarText(value) {
  return String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/([;,])/g, '\\$1');
}

function calendarDate(value) {
  return value.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function foldCalendarLine(line) {
  let output = '';
  let size = 0;
  for (const character of line) {
    const length = calendarEncoding.encode(character).length;
    if (size + length > 75) {
      output += '\r\n ';
      size = 1;
    }
    output += character;
    size += length;
  }
  return output;
}

export function invitationCalendar(id, event, now = new Date()) {
  const end = event.endsAt?.toDate();
  const start = event.startsAt.toDate();
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//OpenLoop//Meetup Calendar//EN',
    'BEGIN:VEVENT',
    'UID:' + encodeURIComponent(id) + '@openloop',
    'DTSTAMP:' + calendarDate(now),
    'DTSTART:' + calendarDate(start),
    ...(end && end > start ? ['DTEND:' + calendarDate(end)] : []),
    'SUMMARY:' + calendarText(event.title),
    'LOCATION:' + calendarText(event.location),
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.map(foldCalendarLine).join('\r\n') + '\r\n';
}
