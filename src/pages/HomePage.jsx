import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getAuth, signInAnonymously } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { db } from '../firebase.js';
import {
  activities,
  availableEvents,
  formatStart,
  freeBlockRange,
  recommendedEvents,
} from '../data/homeEvents.js';
import { localDateTime } from '../data/invitation.js';
import { locationLabel } from '../data/meetupLocation.js';
import heroImage from '../assets/home-hero.jpg';
import './HomeHero.css';

function ProfileSetupSheet({ dismiss, openProfile }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="setup-sheet"
      aria-labelledby="setup-heading"
      aria-describedby="setup-description"
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
    >
      <button
        type="button"
        className="setup-close"
        aria-label="Close profile setup prompt"
        onClick={dismiss}
      >
        ×
      </button>
      <span className="setup-icon" aria-hidden="true">
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
        >
          <circle cx="12" cy="8" r="3.5" />
          <path d="M5 20a7 7 0 0 1 14 0" />
        </svg>
      </span>
      <p className="setup-eyebrow">One quick step</p>
      <h2 id="setup-heading">Set up your profile first</h2>
      <p id="setup-description">
        A profile gives classmates a little context before they join your
        invitation.
      </p>
      <button type="button" className="setup-primary" onClick={openProfile}>
        Set up profile <span aria-hidden="true">→</span>
      </button>
      <button type="button" className="setup-secondary" onClick={dismiss}>
        Not now
      </button>
    </dialog>
  );
}

function Dialog({ title, close, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="app-dialog home-dialog"
      aria-labelledby="home-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <h2 id="home-dialog-title">{title}</h2>
      {children}
      <button type="button" onClick={close}>
        Close
      </button>
    </dialog>
  );
}

function Friends({ events, uid, now }) {
  const ids = [
    ...new Set(
      events
        .filter(
          (event) =>
            event.endsAt &&
            event.endsAt <= now &&
            event.attendeeIds.includes(uid)
        )
        .flatMap((event) => event.attendeeIds)
    ),
  ]
    .filter((id) => id !== uid)
    .sort();
  const key = JSON.stringify(ids);
  const [names, setNames] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    setNames(null);
    setError('');
    Promise.all(
      JSON.parse(key).map(async (id) => {
        const snapshot = await getDoc(doc(db, 'publicProfiles', id));
        return snapshot.data()?.displayName || 'OpenLoop member';
      })
    )
      .then((result) => {
        if (active) setNames(result);
      })
      .catch(() => {
        if (active) setError('Couldn’t load connections. Close and try again.');
      });
    return () => {
      active = false;
    };
  }, [key]);
  if (error) return <p role="alert">{error}</p>;
  if (!names) return <p role="status">Loading connections…</p>;
  if (!names.length)
    return <p>People you’ve met at past events will appear here.</p>;
  return (
    <ul>
      {names.map((name, index) => (
        <li key={ids[index]}>{name}</li>
      ))}
    </ul>
  );
}

function CoffeeIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9Z" />
      <path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16" />
      <path d="M8 3v3M12 3v3" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M7 17 17 7M9 7h8v8" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="4" y="5" width="16" height="15" rx="2.5" />
      <path d="M4 10h16M8.5 3v4M15.5 3v4" />
      <path
        d="M8 13.5h.01M12 13.5h.01M16 13.5h.01M8 17h.01M12 17h.01"
        strokeWidth="2.4"
      />
    </svg>
  );
}

function PeopleIcon() {
  return (
    <svg
      width="22"
      height="22"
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

function ChevronIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

// Short label and stripe color for each activity on the event cards.
const ACTIVITY_STYLE = {
  Lunch: { label: 'Lunch', color: '#E07A5F' },
  Coffee: { label: 'Coffee', color: '#A8684A' },
  Studying: { label: 'Study', color: '#D9A13B' },
  Library: { label: 'Library', color: '#D9A13B' },
  'Walk between classes': { label: 'Walk', color: '#3451C7' },
  'Campus errands': { label: 'Errands', color: '#4F8A5B' },
};

function activityOf(event) {
  return event.activity || event.category || '';
}

// Cache display names so each attendee is only fetched once.
const nameCache = new Map();

function loadName(id) {
  if (!nameCache.has(id)) {
    nameCache.set(
      id,
      getDoc(doc(db, 'publicProfiles', id))
        .then((snapshot) => snapshot.data()?.displayName || '')
        .catch(() => '')
    );
  }
  return nameCache.get(id);
}

function Avatars({ ids }) {
  const shown = ids.slice(0, 3);
  const key = JSON.stringify(shown);
  const [initials, setInitials] = useState(() => shown.map(() => ''));
  useEffect(() => {
    let active = true;
    Promise.all(JSON.parse(key).map(loadName)).then((names) => {
      if (active) {
        setInitials(names.map((name) => name.trim().charAt(0).toUpperCase()));
      }
    });
    return () => {
      active = false;
    };
  }, [key]);
  if (!shown.length) return null;
  return (
    <span className="hh-avatars" aria-hidden="true">
      {initials.map((letter, index) => (
        <span
          key={shown[index]}
          className={'hh-avatar hh-avatar-' + (index % 3)}
        >
          {letter || '·'}
        </span>
      ))}
    </span>
  );
}

function isSameDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export default function HomePage() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const publicSection = useRef(null);
  const [uid, setUid] = useState('');
  const [profile, setProfile] = useState(null);
  const [events, setEvents] = useState(null);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const [activity, setActivity] = useState(state?.activity || 'All activities');
  const [time, setTime] = useState(state?.time || 'Any time');
  const [expanded, setExpanded] = useState(Boolean(state?.expanded));
  const [panel, setPanel] = useState(null);
  const [now, setNow] = useState(() => new Date());
  const recommendationSection = useRef(null);
  const [freeBlock, setFreeBlock] = useState(
    () =>
      state?.freeBlock || {
        date: localDateTime(new Date()).slice(0, 10),
        start: '',
        end: '',
        interest: '',
      }
  );
  const [matchedBlock, setMatchedBlock] = useState(state?.matchedBlock || null);
  const [matchError, setMatchError] = useState('');

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15000);
    function refresh() {
      window.scrollTo({ top: 0 });
      setRevision((value) => value + 1);
    }
    window.addEventListener('openloop:home', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('openloop:home', refresh);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const stops = [];
    setError('');
    setEvents(null);
    setProfile(null);
    function fail(err) {
      if (active) setError('Couldn’t load Home. ' + (err.code || err.message));
    }
    async function connect() {
      const auth = getAuth(db.app);
      await auth.authStateReady();
      if (!active) return;
      const user = auth.currentUser || (await signInAnonymously(auth)).user;
      if (!active) return;
      setUid(user.uid);
      stops.push(
        onSnapshot(
          doc(db, 'profiles', user.uid),
          (snapshot) => {
            setProfile(snapshot.data() || {});
          },
          fail
        )
      );
      const publicQuery = query(
        collection(db, 'events'),
        where('visibility', '==', 'public')
      );
      stops.push(
        onSnapshot(
          publicQuery,
          (snapshot) => {
            setEvents(
              snapshot.docs.map((item) => {
                const event = item.data();
                return {
                  ...event,
                  id: item.id,
                  startsAt: event.startsAt?.toDate?.(),
                  endsAt: event.endsAt?.toDate?.(),
                  attendeeIds: Array.isArray(event.attendeeIds)
                    ? event.attendeeIds
                    : [],
                };
              })
            );
          },
          fail
        )
      );
    }
    connect().catch(fail);
    return () => {
      active = false;
      stops.forEach((stop) => stop());
    };
  }, [revision]);

  const all = events || [];
  const ready = !!profile && events !== null && !error;
  const setup = Boolean(profile?.displayName?.trim() && profile.school);
  const created = all.some((event) => event.creatorId === uid);
  const joined = all.some(
    (event) => event.creatorId !== uid && event.attendeeIds.includes(uid)
  );
  const count = Number(setup) + Number(created) + Number(joined);
  const filtered = availableEvents(all, activity, time, now, uid);
  const plansToday = all.filter(
    (event) =>
      event.startsAt &&
      isSameDay(event.startsAt, now) &&
      (!event.endsAt || event.endsAt > now)
  ).length;

  // Recommended for you: public meetups that start during a free block
  // and match one interest (or the interests saved in the profile).
  const profileInterests = Array.isArray(profile?.interests)
    ? profile.interests
    : [];
  const matchInterests = matchedBlock?.interest
    ? [matchedBlock.interest]
    : profileInterests;
  const matches = matchedBlock
    ? recommendedEvents(all, matchedBlock, matchInterests, now, uid)
    : [];

  function updateFreeBlock(field, value) {
    setFreeBlock((previous) => ({ ...previous, [field]: value }));
    setMatchedBlock(null);
    setMatchError('');
  }

  function findRecommendations(event) {
    event.preventDefault();
    const range = freeBlockRange(freeBlock);
    if (!range || range.to <= now) {
      setMatchError(
        'Choose a free block that ends after it starts and has time remaining.'
      );
      return;
    }
    if (!freeBlock.interest && !profileInterests.length) {
      setMatchError('Choose an interest to find matching meetups.');
      return;
    }
    setMatchError('');
    setMatchedBlock(freeBlock);
  }

  function createInvitation() {
    if (setup) navigate('/create');
    else setPanel('setup');
  }

  function eventCard(event, recommendation) {
    const type = activityOf(event);
    const look = ACTIVITY_STYLE[type] || { label: type, color: '#8A8F9C' };
    return (
      <li key={event.id}>
        <button
          className="hh-event"
          style={{ '--stripe': look.color }}
          aria-label={
            (recommendation ? 'View recommended meetup ' : 'View ') +
            event.title +
            ', ' +
            formatStart(event.startsAt, now) +
            ', ' +
            event.attendeeIds.length +
            ' of ' +
            event.capacity +
            ' joined'
          }
          onClick={() => {
            navigate('/publish/' + encodeURIComponent(event.id), {
              state: {
                from: '/',
                home: { activity, time, expanded, freeBlock, matchedBlock },
                ...(recommendation && {
                  recommendation: { ...matchedBlock, activity: event.activity },
                }),
              },
            });
          }}
        >
          <span className="hh-event-main">
            {look.label && <span className="hh-event-type">{look.label}</span>}
            <strong className="hh-event-title">{event.title}</strong>
            <span className="hh-event-time">
              {formatStart(event.startsAt, now)}
            </span>
            {event.location && (
              <span className="hh-event-place">
                <PinIcon />
                {locationLabel(event.location)}
              </span>
            )}
          </span>
          <span className="hh-event-side">
            <Avatars ids={event.attendeeIds} />
            <span className="hh-event-count">
              {event.attendeeIds.length} of {event.capacity} joined
            </span>
          </span>
        </button>
      </li>
    );
  }

  const steps = [
    {
      label: 'Set up your profile',
      hint: 'Tell the community who you are',
      done: setup,
      onClick: () => navigate('/profile'),
    },
    {
      label: 'Create your first invitation',
      hint: 'Turn a free block into a plan',
      done: created,
      onClick: createInvitation,
    },
    {
      label: 'Join a public event',
      hint: 'Find a plan that fits your day',
      done: joined,
      onClick: () => {
        publicSection.current?.scrollIntoView();
        publicSection.current?.focus({ preventScroll: true });
      },
    },
  ];

  return (
    <div className="openloop-home">
      <header className="hh-hero">
        <p className="hh-eyebrow">Columbia campus</p>
        <h1>
          Make space for <em>something spontaneous.</em>
        </h1>
        <p className="hh-subtitle">
          {setup
            ? 'Welcome back, ' +
              profile.displayName.trim().split(/\s+/)[0] +
              '.'
            : 'Short plans with classmates nearby. No group chat required.'}
        </p>
        <figure className="hh-image">
          <img
            src={heroImage}
            alt="Three students with coffee and books walking together on campus"
          />
          {ready && (
            <figcaption className="hh-badge">
              <CoffeeIcon />
              <span>
                <strong>
                  {plansToday} {plansToday === 1 ? 'plan' : 'plans'}
                </strong>
                happening today
              </span>
            </figcaption>
          )}
        </figure>
      </header>

      {error && (
        <div role="alert">
          {error}{' '}
          <button onClick={() => setRevision((v) => v + 1)}>Try again</button>
        </div>
      )}
      {!ready && !error && <p role="status">Loading Home…</p>}

      {ready && count < 3 && (
        <section className="hh-checklist" aria-labelledby="hh-checklist-title">
          <div className="hh-checklist-head">
            <div>
              <p className="hh-eyebrow">Your first loop</p>
              <h2 id="hh-checklist-title">Get started</h2>
            </div>
            <span className="hh-count" aria-label={count + ' of 3 steps done'}>
              {count} of 3
            </span>
          </div>
          <ol className="hh-steps">
            {steps.map((step, index) => (
              <li key={step.label} className={step.done ? 'hh-done' : ''}>
                <span className="hh-num" aria-hidden="true">
                  {step.done ? '✓' : index + 1}
                </span>
                <span className="hh-text">
                  <strong>{step.label}</strong>
                  <span>{step.hint}</span>
                </span>
                {step.done ? (
                  <span className="hh-done-label">Done</span>
                ) : index === 0 ? (
                  <button className="hh-start" onClick={step.onClick}>
                    Start
                  </button>
                ) : (
                  <button
                    className="hh-arrow"
                    aria-label={step.label}
                    onClick={step.onClick}
                  >
                    <ArrowIcon />
                  </button>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="hh-quick" aria-labelledby="hh-quick-title">
        <h2 id="hh-quick-title">Quick access</h2>
        <div className="hh-quick-grid">
          <button
            className="hh-tile"
            disabled={profile === null}
            onClick={createInvitation}
          >
            <span className="hh-tile-icon hh-tile-coral">
              <PlusIcon />
            </span>
            <strong>Create a plan</strong>
            <span>Invite classmates</span>
          </button>
          <button className="hh-tile" onClick={() => navigate('/events')}>
            <span className="hh-tile-icon hh-tile-blue">
              <CalendarIcon />
            </span>
            <strong>My calendar</strong>
            <span>Your upcoming loops</span>
          </button>
          <button
            className="hh-tile"
            disabled={!ready}
            onClick={() => setPanel('friends')}
          >
            <span className="hh-tile-icon hh-tile-gold">
              <PeopleIcon />
            </span>
            <strong>Connections</strong>
            <span>People you’ve met</span>
          </button>
        </div>
      </section>

      <section
        ref={recommendationSection}
        tabIndex={-1}
        className="hh-rec"
        aria-labelledby="hh-rec-title"
      >
        <p className="hh-eyebrow">Fits your schedule</p>
        <h2 id="hh-rec-title">Recommended for you</h2>
        <p className="hh-rec-intro">
          Tell us when you’re free and we’ll find meetups that start then.
        </p>
        <form className="hh-rec-form" onSubmit={findRecommendations}>
          <label className="hh-rec-field hh-rec-wide">
            <span>Free block date</span>
            <input
              type="date"
              required
              value={freeBlock.date}
              min={localDateTime(now).slice(0, 10)}
              onChange={(e) => updateFreeBlock('date', e.target.value)}
            />
          </label>
          <label className="hh-rec-field">
            <span>From</span>
            <input
              type="time"
              required
              value={freeBlock.start}
              onChange={(e) => updateFreeBlock('start', e.target.value)}
            />
          </label>
          <label className="hh-rec-field">
            <span>To</span>
            <input
              type="time"
              required
              value={freeBlock.end}
              onChange={(e) => updateFreeBlock('end', e.target.value)}
            />
          </label>
          <label className="hh-rec-field hh-rec-wide">
            <span>Interest</span>
            <span className="hh-select">
              <select
                value={freeBlock.interest}
                onChange={(e) => updateFreeBlock('interest', e.target.value)}
              >
                <option value="">
                  {profileInterests.length
                    ? 'My profile interests'
                    : 'Choose an interest'}
                </option>
                {activities.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
              <ChevronIcon />
            </span>
          </label>
          <button className="hh-rec-submit" type="submit" disabled={!ready}>
            Find meetups
          </button>
        </form>
        {matchError && (
          <p className="hh-rec-error" role="alert">
            {matchError}
          </p>
        )}
        {matchedBlock && ready && (
          <p className="hh-rec-status" role="status">
            {matches.length === 0
              ? 'No meetups match this free block and interest yet.'
              : matches.length +
                (matches.length === 1 ? ' meetup matches.' : ' meetups match.')}
          </p>
        )}
        {matches.length > 0 && (
          <ul className="hh-event-list">
            {matches.map((event) => eventCard(event, true))}
          </ul>
        )}
      </section>

      <section
        ref={publicSection}
        tabIndex={-1}
        className="hh-events"
        aria-labelledby="hh-events-title"
      >
        <div className="hh-events-head">
          <div>
            <p className="hh-eyebrow">Happening nearby</p>
            <h2 id="hh-events-title">Open invitations</h2>
          </div>
          {filtered.length > 3 && (
            <button
              className="hh-see-all"
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? 'Show fewer' : 'See all'}
            </button>
          )}
        </div>
        {state?.notice && (
          <p className="hh-notice" role="status">
            {state.notice}
          </p>
        )}
        <div className="hh-filters">
          <label className="hh-select">
            <span className="hh-visually-hidden">Activity filter</span>
            <select
              value={activity}
              onChange={(e) => setActivity(e.target.value)}
            >
              {['All activities', ...activities].map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
            <ChevronIcon />
          </label>
          <label className="hh-select">
            <span className="hh-visually-hidden">Time filter</span>
            <select value={time} onChange={(e) => setTime(e.target.value)}>
              {['Any time', 'Today', 'Tomorrow', 'This week'].map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
            <ChevronIcon />
          </label>
        </div>
        {ready && !filtered.length && (
          <div className="hh-empty">
            <p>No events match these filters.</p>
            <button
              onClick={() => {
                setActivity('All activities');
                setTime('Any time');
                setRevision((v) => v + 1);
              }}
            >
              Clear filters
            </button>
          </div>
        )}
        <ul className="hh-event-list">
          {(expanded ? filtered : filtered.slice(0, 3)).map((event) =>
            eventCard(event, false)
          )}
        </ul>
      </section>

      {panel === 'setup' && (
        <ProfileSetupSheet
          dismiss={() => setPanel(null)}
          openProfile={() => navigate('/profile')}
        />
      )}
      {panel === 'friends' && (
        <Dialog title="Connections" close={() => setPanel(null)}>
          <Friends events={all} uid={uid} now={now} />
        </Dialog>
      )}
    </div>
  );
}
