const DAY = 86_400_000;
export const MAX_DAYS = 14;

export function today() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}

// Returns every YYYY-MM-DD from start to end, inclusive.
export function expandDays(start, end) {
  const from = Date.parse(start);
  const to = Date.parse(end);
  if (Number.isNaN(from) || Number.isNaN(to)) throw new RangeError('Invalid date');
  if (to < from) throw new RangeError('End date is before start date');
  const count = (to - from) / DAY + 1;
  if (count > MAX_DAYS) throw new RangeError(`Maximum booking is ${MAX_DAYS} days`);
  return Array.from({ length: count }, (_, i) => new Date(from + i * DAY).toISOString().slice(0, 10));
}
