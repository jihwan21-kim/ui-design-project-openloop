import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { getAuth, signInAnonymously } from 'firebase/auth';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../firebase.js';
import {
  weekDays,
  dateValue,
  readDate,
  personalEvents,
  inPeriod,
} from '../data/calendar.js';
import './CalendarPage.css';

const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const rangeFormat = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});
const dayFormat = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
});
const weekdayFormat = new Intl.DateTimeFormat(undefined, { weekday: 'long' });
const timeFormat = new Intl.DateTimeFormat(undefined, {
  hour: 'numeric',
  minute: '2-digit',
});

// Short label for each activity chip.
const ACTIVITY_LABEL = {
  'Walk between classes': 'Walk',
  Studying: 'Study',
  'Campus errands': 'Errands',
};

function addDays(date, amount) {
  const next = new Date(date);
  next.setHours(12, 0, 0, 0);
  next.setDate(next.getDate() + amount);
  return next;
}

function PinIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11Z" />
      <circle cx="12" cy="10" r="2.3" />
    </svg>
  );
}

function PeopleIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="9" cy="8" r="3.5" />
      <path d="M3 20a6 6 0 0 1 12 0" />
      <path d="M15.5 4.7a3.5 3.5 0 0 1 0 6.6M17.5 14.4A6 6 0 0 1 21 20" />
    </svg>
  );
}

function ChevronRight() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m9 6 6 6-6 6" />
    </svg>
  );
}

export default function EventsCalendarPage() {
  const [params, setParams] = useSearchParams();
  const { search, state } = useLocation();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(timer);
  }, []);
  const anchor = readDate(params.get('week')) || now;
  const days = weekDays(anchor);
  const period = params.get('period') === 'past' ? 'past' : 'upcoming';
  const selected = params.get('day');
  function change(week, period, day = '') {
    const next = { week: dateValue(week), period };
    if (day) next.day = day;
    setParams(next, { replace: true });
  }
  const [events, setEvents] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    let unsubscribe;
    setEvents(null);
    setError('');
    function failed(err) {
      if (active)
        setError('Couldn’t load your calendar. ' + (err.code || err.message));
    }
    async function connect() {
      const auth = getAuth(db.app);
      await auth.authStateReady();
      if (!active) return;
      const user = auth.currentUser || (await signInAnonymously(auth)).user;
      if (!active) return;
      const source = query(
        collection(db, 'events'),
        where('visibility', '==', 'public')
      );
      unsubscribe = onSnapshot(
        source,
        (snapshot) => {
          if (active)
            setEvents(
              personalEvents(
                snapshot.docs.map((item) => ({
                  ...item.data(),
                  id: item.id,
                })),
                user.uid
              )
            );
        },
        failed
      );
    }
    connect().catch(failed);
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [attempt]);

  const allEvents = events || [];
  const counts = new Map();
  for (const event of allEvents) {
    const key = dateValue(event.start);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const weekKeys = days.map(dateValue);
  const todayKey = dateValue(now);

  // The list always shows 3 days.
  // Upcoming: the start day and the 2 days after it (start = today by default).
  // Past: the start day and the 2 days before it (start = yesterday by default).
  // Tapping a day in the strip makes it the start day.
  const selectedDate = selected ? readDate(selected) : null;
  const start = selectedDate || addDays(now, period === 'past' ? -1 : 0);
  const step = period === 'past' ? -1 : 1;
  const rowDays = [0, 1, 2].map((offset) => addDays(start, offset * step));
  const rowKeys = rowDays.map(dateValue);
  const dayByKey = new Map(rowDays.map((day) => [dateValue(day), day]));

  // Without a selected day, Upcoming hides plans that already ended today
  // and Past hides plans that haven't happened yet. A selected day shows
  // everything on it.
  const listed = selectedDate
    ? allEvents
    : allEvents.filter((event) => inPeriod(event, now, period));
  const agenda = listed
    .filter((event) => rowKeys.includes(dateValue(event.start)))
    .sort((a, b) => a.start - b.start);

  function moveWeek(delta) {
    const next = new Date(days[0]);
    next.setDate(next.getDate() + 7 * delta);
    const week = weekDays(next);
    const nextPeriod =
      dateValue(week[6]) < todayKey
        ? 'past'
        : dateValue(week[0]) > todayKey
        ? 'upcoming'
        : period;
    change(next, nextPeriod);
  }

  return (
    <section className="cp-page">
      <header className="cp-header">
        <div>
          <p className="cp-eyebrow">Your schedule</p>
          <h1>Calendar</h1>
          <p className="cp-subtitle">
            Plans you’re hosting and invitations you’ve joined.
          </p>
        </div>
        <Link className="cp-create" to="/create">
          <span aria-hidden="true">+</span> New plan
        </Link>
      </header>

      {state?.notice && (
        <p className="cp-notice" role="status">
          {state.notice}
        </p>
      )}

      <section className="cp-week" aria-label="Choose a week or day">
        <div className="cp-week-bar">
          <button
            className="cp-arrow"
            aria-label="Previous week"
            onClick={() => moveWeek(-1)}
          >
            ‹
          </button>
          <h2 aria-live="polite">
            {rangeFormat.formatRange(days[0], days[6])}
          </h2>
          <button
            className="cp-arrow"
            aria-label="Next week"
            onClick={() => moveWeek(1)}
          >
            ›
          </button>
          {!weekKeys.includes(todayKey) && (
            <button
              className="cp-this-week"
              onClick={() => change(now, 'upcoming')}
            >
              This week
            </button>
          )}
        </div>
        <div className="cp-strip">
          {days.map((day, index) => {
            const key = dateValue(day);
            const isToday = key === todayKey;
            const isSelected = key === selected;
            return (
              <button
                key={key}
                className={
                  'cp-day' +
                  (isToday ? ' cp-today' : '') +
                  (isSelected ? ' cp-selected' : '')
                }
                aria-pressed={isSelected}
                aria-current={isToday ? 'date' : undefined}
                aria-label={
                  dayFormat.format(day) +
                  ', ' +
                  (counts.get(key) || 0) +
                  ' events'
                }
                onClick={() => change(anchor, period, isSelected ? '' : key)}
              >
                <span className="cp-day-name">{weekdays[index]}</span>
                <span className="cp-day-num">{day.getDate()}</span>
                <span
                  className={'cp-dot' + (counts.has(key) ? ' cp-dot-on' : '')}
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>
      </section>

      <div className="cp-toggle" role="group" aria-label="Event period">
        {['upcoming', 'past'].map((value) => (
          <button
            key={value}
            aria-pressed={period === value}
            onClick={() => {
              const incompatible =
                value === 'past'
                  ? weekKeys[0] > todayKey
                  : weekKeys[6] < todayKey;
              change(incompatible ? now : anchor, value);
            }}
          >
            {value === 'past' ? 'Past' : 'Upcoming'}
          </button>
        ))}
      </div>

      {error ? (
        <div className="cp-message" role="alert">
          <p>{error}</p>
          <button onClick={() => setAttempt((n) => n + 1)}>Try again</button>
        </div>
      ) : events === null ? (
        <p className="cp-message" role="status">
          Loading events…
        </p>
      ) : (
        <ol className="cp-agenda">
          {rowKeys.map((key) => {
            const day = dayByKey.get(key);
            const items = agenda.filter(
              (event) => dateValue(event.start) === key
            );
            return (
              <li key={key} className="cp-day-row">
                <div className="cp-date" aria-hidden="true">
                  <span className="cp-date-num">
                    {String(day.getDate()).padStart(2, '0')}
                  </span>
                  <span className="cp-date-name">
                    {weekdayFormat.format(day)}
                  </span>
                </div>
                <div className="cp-day-events">
                  <h3 className="cp-visually-hidden">
                    {dayFormat.format(day)}
                  </h3>
                  {!items.length ? (
                    <p className="cp-empty-day">
                      {key >= todayKey
                        ? 'No plans yet. Leave a little room for something spontaneous.'
                        : 'Nothing on this day.'}
                    </p>
                  ) : (
                    items.map((event) => {
                      const joined = Array.isArray(event.attendeeIds)
                        ? event.attendeeIds.length
                        : null;
                      const activity = event.activity || '';
                      return (
                        <Link
                          key={event.id}
                          className={
                            'cp-event ' +
                            (event.hosting ? 'cp-hosting' : 'cp-going')
                          }
                          to={'/publish/' + encodeURIComponent(event.id)}
                          state={{ from: '/events', calendarSearch: search }}
                        >
                          <span className="cp-event-time">
                            {timeFormat.format(event.start)}
                          </span>
                          <span className="cp-event-body">
                            <span className="cp-event-role">
                              {event.hosting ? 'Hosting' : 'Going'}
                            </span>
                            <strong className="cp-event-title">
                              {event.title}
                            </strong>
                            {event.location && (
                              <span className="cp-event-place">
                                <PinIcon />
                                {event.location}
                              </span>
                            )}
                            <span className="cp-chips">
                              {joined !== null && event.capacity && (
                                <span className="cp-chip">
                                  <PeopleIcon />
                                  {joined} of {event.capacity}
                                </span>
                              )}
                              {activity && (
                                <span className="cp-chip">
                                  {ACTIVITY_LABEL[activity] || activity}
                                </span>
                              )}
                            </span>
                          </span>
                          <span className="cp-event-go">
                            <ChevronRight />
                          </span>
                        </Link>
                      );
                    })
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
