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
