export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());

export function isOverdue(booking) {
  return booking.status === 'approved' && booking.days.at(-1) < today();
}

export function isBorrowed(booking) {
  const currentDay = today();
  return booking.status === 'approved'
    && booking.days[0] <= currentDay
    && booking.days.at(-1) >= currentDay;
}
