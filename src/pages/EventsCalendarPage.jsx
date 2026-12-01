import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { getAuth, signInAnonymously } from 'firebase/auth';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../firebase.js';
import { locationLabel } from '../data/meetupLocation.js';
import {
  weekDays,
  dateValue,
  readDate,
  personalEvents,
  inPeriod,
} from '../data/calendar.js';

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
const timeFormat = new Intl.DateTimeFormat(undefined, {
  hour: 'numeric',
  minute: '2-digit',
});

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

  const visible = (events || []).filter((event) =>
    inPeriod(event, now, period)
  );
  const counts = new Map();
  for (const event of visible) {
    const key = dateValue(event.start);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const weekKeys = days.map(dateValue);
  const agenda = visible.filter(
    (event) =>
      weekKeys.includes(dateValue(event.start)) &&
      (!selected || selected === dateValue(event.start))
  );
  if (period === 'past') agenda.reverse();

  function moveWeek(delta) {
    const next = new Date(days[0]);
    next.setDate(next.getDate() + 7 * delta);
    const week = weekDays(next);
    const today = dateValue(now);
    const nextPeriod =
      dateValue(week[6]) < today
        ? 'past'
        : dateValue(week[0]) > today
        ? 'upcoming'
        : period;
    change(next, nextPeriod);
  }

  return (
    <section className="ol-calendar">
      <header className="page-heading-row">
        <h1>My calendar</h1>
        <Link className="primary-action" to="/create">
          Create event
        </Link>
      </header>
      {state?.notice && <p role="status">{state.notice}</p>}
      <section className="cal-month" aria-label="Choose a week or day">
        <div className="cal-toolbar">
          <button aria-label="Previous week" onClick={() => moveWeek(-1)}>
            ‹
          </button>
          <h2 aria-live="polite">
            {rangeFormat.formatRange(days[0], days[6])}
          </h2>
          <button aria-label="Next week" onClick={() => moveWeek(1)}>
            ›
          </button>
        </div>
        <div className="cal-grid">
          {weekdays.map((label) => (
            <span key={label} className="cal-weekday">
              {label}
            </span>
          ))}
          {days.map((day) => {
            const key = dateValue(day);
            return (
              <button
                key={key}
                className="cal-day"
                aria-pressed={key === selected}
                aria-current={key === dateValue(now) ? 'date' : undefined}
                aria-label={
                  dayFormat.format(day) +
                  ', ' +
                  (counts.get(key) || 0) +
                  ' events'
                }
                onClick={() =>
                  change(anchor, period, key === selected ? '' : key)
                }
              >
                {day.getDate()}
                {counts.has(key) && (
                  <span className="cal-dot" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
        <button onClick={() => change(now, 'upcoming')}>This week</button>
      </section>
      <div className="choice-group" role="group" aria-label="Event period">
        {['upcoming', 'past'].map((value) => (
          <button
            key={value}
            aria-pressed={period === value}
            onClick={() => {
              const today = dateValue(now);
              const incompatible =
                value === 'past' ? weekKeys[0] > today : weekKeys[6] < today;
              change(incompatible ? now : anchor, value);
            }}
          >
            {value === 'past' ? 'Past' : 'Upcoming'}
          </button>
        ))}
      </div>
      {error ? (
        <div role="alert">
          {error}{' '}
          <button onClick={() => setAttempt((n) => n + 1)}>Try again</button>
        </div>
      ) : events === null ? (
        <p role="status">Loading events…</p>
      ) : !agenda.length ? (
        <p>
          No {period} events {selected ? 'on this day' : 'this week'}.
        </p>
      ) : (
        agenda.map((event) => (
          <Link
            key={event.id}
            className="cal-event cal-host-link"
            to={'/publish/' + encodeURIComponent(event.id)}
            state={{ from: '/events', calendarSearch: search }}
          >
            <strong>{event.title}</strong>
            <span>
              {dayFormat.format(event.start)} · {timeFormat.format(event.start)}{' '}
              · {event.hosting ? 'Hosting' : 'Going'}
            </span>
            {event.location && <span>{locationLabel(event.location)}</span>}
          </Link>
        ))
      )}
    </section>
  );
}
