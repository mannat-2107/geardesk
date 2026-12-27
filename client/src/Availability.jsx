import { useEffect, useRef, useState } from 'react';
import { CalendarDays, Check, Circle, X } from 'lucide-react';
import { api } from './api.js';

const DAY = 86_400_000;
const MAX_RANGE_DAYS = 14;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function todayInKolkata() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}

function addDays(date, count) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + count * DAY).toISOString().slice(0, 10);
}

function dateDifference(start, end) {
  return (Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / DAY;
}

function calendarCells(today) {
  const firstWeekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const previous = Array.from({ length: firstWeekday }, (_, index) => ({
    date: addDays(today, index - firstWeekday),
    past: true,
  }));
  const nextThirty = Array.from({ length: 30 }, (_, index) => ({
    date: addDays(today, index),
    past: false,
  }));
  return [...previous, ...nextThirty];
}

function formatAccessibleDate(date) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(`${date}T00:00:00Z`));
}

function monthLabel(date) {
  return new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short' })
    .format(new Date(`${date}T00:00:00Z`));
}

export default function Availability({ itemId, refreshKey, range, onRangeChange }) {
  const [availability, setAvailability] = useState({
    itemId: '',
    refreshKey: null,
    days: [],
    loading: true,
    error: '',
  });
  const [focusedDate, setFocusedDate] = useState('');
  const buttonRefs = useRef(new Map());
  const today = todayInKolkata();
  const cells = calendarCells(today);
  const matchesRequest = availability.itemId === itemId && availability.refreshKey === refreshKey;
  const dayAvailability = new Map(
    matchesRequest ? availability.days.map((entry) => [entry.date, entry]) : [],
  );
  const loading = !matchesRequest || availability.loading;
  const error = matchesRequest ? availability.error : '';

  useEffect(() => {
    let current = true;
    setAvailability({ itemId, refreshKey, days: [], loading: true, error: '' });

    api(`/items/${itemId}/availability`)
      .then((data) => {
        if (!Array.isArray(data.days)) throw new Error('Invalid availability response');
        if (current) setAvailability({ itemId, refreshKey, days: data.days, loading: false, error: '' });
      })
      .catch((err) => {
        if (current) setAvailability({ itemId, refreshKey, days: [], loading: false, error: err.message });
      });

    return () => { current = false; };
  }, [itemId, refreshKey]);

  function isDisabled(date, past = false) {
    const info = dayAvailability.get(date);
    if (past || date < today || loading || error || (info && info.free <= 0)) return true;
    if (range.start && !range.end && date >= range.start) {
      if (dateDifference(range.start, date) >= MAX_RANGE_DAYS) return true;
      for (let offset = 0; offset <= dateDifference(range.start, date); offset += 1) {
        const spanInfo = dayAvailability.get(addDays(range.start, offset));
        if (spanInfo && spanInfo.free <= 0) return true;
      }
    }
    return false;
  }

  function chooseDate(date, past) {
    if (isDisabled(date, past)) return;
    setFocusedDate(date);
    if (!range.start || range.end || date < range.start) {
      onRangeChange({ start: date, end: '' });
    } else {
      onRangeChange({ ...range, end: date });
    }
  }

  function moveFocus(event, index) {
    const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
    if (!offset) return;
    event.preventDefault();
    for (let nextIndex = index + offset; nextIndex >= 0 && nextIndex < cells.length; nextIndex += offset) {
      const cell = cells[nextIndex];
      if (!isDisabled(cell.date, cell.past)) {
        setFocusedDate(cell.date);
        buttonRefs.current.get(cell.date)?.focus();
        break;
      }
    }
  }

  const availableFocusDate = cells.find((cell) =>
    cell.date === focusedDate && !isDisabled(cell.date, cell.past))?.date
    ?? cells.find((cell) => !isDisabled(cell.date, cell.past))?.date;

  return (
    <div className="booking-calendar">
      <div className="calendar-heading">
        <h3><CalendarDays size={18} />Choose dates</h3>
        <p>Next 30 days · dates are in Asia/Kolkata time.</p>
      </div>
      {error && <p role="alert">{error}</p>}
      {loading && <p role="status">Loading booked dates...</p>}
      <div className="calendar-weekdays" aria-hidden="true">
        {WEEKDAYS.map((day) => <span key={day}>{day}</span>)}
      </div>
      <div className="calendar-grid" role="group" aria-label="30-day booking calendar">
        {cells.map((cell, index) => {
          const { date, past } = cell;
          const info = dayAvailability.get(date);
          const booked = Boolean(info && info.free <= 0);
          const selectedStart = range.start === date;
          const selectedEnd = range.end === date;
          const inRange = range.start && range.end && date > range.start && date < range.end;
          const isToday = date === today;
          const disabled = isDisabled(date, past);
          const classes = [
            'calendar-day',
            disabled && (booked ? 'is-booked' : 'is-disabled'),
            selectedStart && 'is-range-start',
            selectedEnd && 'is-range-end',
            inRange && 'is-in-range',
            isToday && 'is-today',
          ].filter(Boolean).join(' ');

          return (
            <button
              key={date}
              ref={(element) => {
                if (element) buttonRefs.current.set(date, element);
                else buttonRefs.current.delete(date);
              }}
              type="button"
              className={classes}
              data-date={date}
              data-past={past || undefined}
              disabled={disabled}
              tabIndex={date === availableFocusDate ? 0 : -1}
              aria-label={`${formatAccessibleDate(date)}${info ? `, ${info.free} of ${info.total} free` : ''}${booked ? ', fully booked' : past ? ', past' : ''}`}
              aria-pressed={Boolean(selectedStart || selectedEnd)}
              onClick={() => chooseDate(date, past)}
              onKeyDown={(event) => moveFocus(event, index)}
              style={index === 0 ? { gridColumnStart: new Date(`${date}T00:00:00Z`).getUTCDay() + 1 } : undefined}
            >
              <span className="calendar-day-number">{date.slice(-2)}</span>
              <span className="calendar-month">{monthLabel(date)}</span>
              {!past && info && (
                <span className="calendar-free">{info.free > 0 ? `${info.free} free` : 'Full'}</span>
              )}
            </button>
          );
        })}
      </div>
      <div className="calendar-legend">
        <span><Check size={14} /> Available</span>
        <span><X size={14} /> Booked</span>
        <span><Circle size={14} /> Selected</span>
      </div>
      <p className="calendar-help">
        Select a start date, then an end date. A booking can be up to 14 days.
        Use arrow keys to move; Enter or Space selects.
      </p>
    </div>
  );
}
