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
        if (active) setError('Couldn’t load friends. Close and try again.');
      });
    return () => {
      active = false;
    };
  }, [key]);
  if (error) return <p role="alert">{error}</p>;
  if (!names) return <p role="status">Loading friends…</p>;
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

export default function HomePage() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const publicSection = useRef(null);
  const recommendationSection = useRef(null);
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
  const [freeBlock, setFreeBlock] = useState(() => state?.freeBlock || {
    date: localDateTime(new Date()).slice(0, 10),
    start: '',
    end: '',
    interest: '',
  });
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
  const profileInterests = Array.isArray(profile?.interests) ? profile.interests : [];
  const matchInterests = matchedBlock?.interest ? [matchedBlock.interest] : profileInterests;
  const matches = matchedBlock ? recommendedEvents(all, matchedBlock, matchInterests, now, uid) : [];

  function updateFreeBlock(field, value) {
    setFreeBlock((previous) => ({ ...previous, [field]: value }));
    setMatchedBlock(null);
    setMatchError('');
  }

  function findRecommendations(event) {
    event.preventDefault();
    const range = freeBlockRange(freeBlock);
    if (!range || range.to <= now) {
      setMatchError('Choose a free block that ends after it starts and has time remaining.');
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

  const steps = [
    ['Set up your profile', 'Start', setup, () => navigate('/profile')],
    ['Create your first invitation', 'Create', created, createInvitation],
    [
      'Join a public event',
      'Browse',
      joined,
      () => {
        publicSection.current?.scrollIntoView();
        publicSection.current?.focus({ preventScroll: true });
      },
    ],
  ];

  return (
    <div className="openloop-home">
      <header className="home-hero">
        <div className="hero-content">
          <h1>Make time<br />to meet.</h1>
          <p>Find classmates for lunch, a walk, or a study break between classes.</p>
          <div className="hero-actions">
            <button className="hero-find" type="button" onClick={() => {
              recommendationSection.current?.scrollIntoView({ block: 'start' });
              recommendationSection.current?.focus({ preventScroll: true });
            }}>Find a meetup</button>
            <button className="hero-create" type="button" disabled={profile === null} onClick={createInvitation}>
              <span aria-hidden="true">＋</span> Create invite
            </button>
          </div>
        </div>
      </header>

      {error && (
        <div role="alert">
          {error}{' '}
          <button onClick={() => setRevision((v) => v + 1)}>Try again</button>
        </div>
      )}
      {!ready && !error && <p role="status">Loading Home…</p>}

      <section ref={recommendationSection} tabIndex={-1} className="home-recommendations" aria-labelledby="home-recommendation-title">
        <h2 id="home-recommendation-title">Recommended for you</h2>
        <p>See what fits your free time and interests.</p>
        <form onSubmit={findRecommendations} className="free-block-form">
          <label className="form-field free-block-date">
            Free block date
            <input type="date" required value={freeBlock.date}
              min={localDateTime(now).slice(0, 10)}
              onInput={(e) => updateFreeBlock('date', e.target.value)} />
          </label>
          <label className="form-field">
            From
            <input type="time" required value={freeBlock.start}
              onInput={(e) => updateFreeBlock('start', e.target.value)} />
          </label>
          <label className="form-field">
            To
            <input type="time" required value={freeBlock.end}
              onInput={(e) => updateFreeBlock('end', e.target.value)} />
          </label>
          <label className="form-field free-block-date">
            Interest
            <select value={freeBlock.interest}
              onChange={(e) => updateFreeBlock('interest', e.target.value)}>
              <option value="">
                {profileInterests.length ? 'My profile interests' : 'Choose an interest'}
              </option>
              {activities.map((option) => <option key={option}>{option}</option>)}
            </select>
          </label>
          <button className="home-primary" type="submit" disabled={!ready}>
            Find meetups
          </button>
        </form>
        {matchError && <p className="error" role="alert">{matchError}</p>}
        {matchedBlock && ready && (
          <p role="status">
            {matches.length === 0
              ? 'No meetups match this free block and interest yet.'
              : matches.length + (matches.length === 1 ? ' meetup matches.' : ' meetups match.')}
          </p>
        )}
        {matches.map((event) => (
          <article className="home-event home-row" key={event.id}>
            <div>
              <span className="home-event-tag">{event.activity}</span>
              <h3>{event.title}</h3>
              <p>{formatStart(event.startsAt, now)} · {event.location}</p>
            </div>
            <button
              type="button"
              aria-label={'View recommended meetup ' + event.title}
              onClick={() => navigate('/publish/' + encodeURIComponent(event.id), {
                state: {
                  from: '/',
                  home: { activity, time, expanded, freeBlock, matchedBlock },
                  recommendation: { ...matchedBlock, activity: event.activity },
                },
              })}
            >
              View
            </button>
          </article>
        ))}
      </section>

      <section className="home-browse" ref={publicSection} tabIndex={-1}>
        <h2>Open invitations</h2>
        {state?.notice && <p role="status">{state.notice}</p>}
        <div className="home-actions">
          <select
            aria-label="Activity filter"
            value={activity}
            onChange={(e) => setActivity(e.target.value)}
          >
            {['All activities', ...activities].map((option) => (
              <option key={option}>{option}</option>
            ))}
          </select>
          <select
            aria-label="Time filter"
            value={time}
            onChange={(e) => setTime(e.target.value)}
          >
            {['Any time', 'Today', 'Tomorrow', 'This week'].map((option) => (
              <option key={option}>{option}</option>
            ))}
          </select>
        </div>
        {ready && !filtered.length && (
          <p>
            No events match these filters.{' '}
            <button
              onClick={() => {
                setActivity('All activities');
                setTime('Any time');
                setRevision((v) => v + 1);
              }}
            >
              Clear filters
            </button>
          </p>
        )}
        {(expanded ? filtered : filtered.slice(0, 3)).map((event) => (
          <article className="home-event home-row" key={event.id}>
            <div>
              <span className="home-event-tag">{event.activity}</span>
              <h3>{event.title}</h3>
              <p>
                {[formatStart(event.startsAt, now), event.location]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              <small>
                {event.attendeeIds.length} of {event.capacity} joined
              </small>
            </div>
            <button
              aria-label={'View ' + event.title}
              onClick={() => {
                navigate('/publish/' + encodeURIComponent(event.id), {
                  state: { from: '/', home: { activity, time, expanded, freeBlock, matchedBlock } },
                });
              }}
            >
              View
            </button>
          </article>
        ))}
        {filtered.length > 3 && (
          <button
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? 'Show fewer events' : 'See all public events'}
          </button>
        )}
      </section>

      {ready && count < 3 && (
        <section className="home-checklist">
          <div className="home-row">
            <h2>Get started</h2>
            <span>{count} of 3 done</span>
          </div>
          <ol>
            {steps.map(([label, action, done, onClick], index) => (
              <li key={label}>
                <span className="home-step" aria-hidden="true">
                  {done ? '✓' : index + 1}
                </span>
                <span>{label}</span>
                <button
                  className={index === 0 && !done ? 'home-primary' : ''}
                  disabled={done}
                  onClick={onClick}
                >
                  {done ? 'Done' : action}
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}
      <div className="home-friends">
        <button type="button" disabled={!ready} onClick={() => setPanel('friends')}>Friends from past meetups</button>
      </div>

      {panel === 'setup' && (
        <ProfileSetupSheet
          dismiss={() => setPanel(null)}
          openProfile={() => navigate('/profile')}
        />
      )}
      {panel === 'friends' && (
        <Dialog title="Friends" close={() => setPanel(null)}>
          <Friends events={all} uid={uid} now={now} />
        </Dialog>
      )}
    </div>
  );
}
