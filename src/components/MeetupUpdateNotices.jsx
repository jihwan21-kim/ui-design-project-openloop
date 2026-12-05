import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../firebase.js';
import { locationLabel } from '../data/meetupLocation.js';
import { updateMeetupNotices } from '../data/meetupUpdates.js';

const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function NoticeDetails({ event }) {
  const before = event.notice.before;
  if (!before) return null;

  const changes = [];
  for (const [key, label] of [['startsAt', 'Start'], ['endsAt', 'End']]) {
    if (before[key] !== event[key]) {
      const previous = before[key] == null ? 'Not set' : dateTime.format(before[key]);
      const current = event[key] == null ? 'Not set' : dateTime.format(event[key]);
      changes.push([label, previous, current]);
    }
  }
  if (before.location !== event.location) {
    const previous = locationLabel(before.location);
    const current = locationLabel(event.location);
    // Two map pins can have the same building name but different coordinates.
    const sameLabel = previous === current;
    changes.push(['Location', (sameLabel ? before.location : previous) || 'Not set',
      (sameLabel ? event.location : current) || 'Not set']);
  }

  return (
    <dl className="meetup-update-details">
      {changes.map(([label, previous, current]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{previous} → {current}</dd>
        </div>
      ))}
    </dl>
  );
}

function readHistory(key, fallback) {
  try {
    const stored = JSON.parse(localStorage.getItem(key));
    return stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : fallback;
  } catch {
    return fallback;
  }
}

function saveHistory(key, history) {
  try {
    localStorage.setItem(key, JSON.stringify(history));
  } catch {
    // Notices can still appear while this page is open.
  }
}

export default function MeetupUpdateNotices() {
  const [uid, setUid] = useState('');
  useEffect(() => onAuthStateChanged(getAuth(db.app), (user) => {
    setUid(user?.uid || '');
  }), []);

  return uid ? <GuestNotices key={uid} uid={uid} /> : null;
}

function GuestNotices({ uid }) {
  const key = 'openloop:meetup-updates:' + uid;
  const [history, setHistory] = useState(() => readHistory(key, {}));
  const current = useRef(history);

  useEffect(() => {
    function syncTabs(event) {
      if (event.key === key) {
        current.current = readHistory(key, {});
        setHistory(current.current);
      }
    }

    window.addEventListener('storage', syncTabs);
    const source = query(collection(db, 'events'), where('visibility', '==', 'public'));
    const stop = onSnapshot(source, { includeMetadataChanges: true }, (snapshot) => {
      if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) return;
      const events = snapshot.docs.map((item) => ({ ...item.data(), id: item.id }));
      const previous = readHistory(key, current.current);
      current.current = updateMeetupNotices(previous, events, uid);
      saveHistory(key, current.current);
      setHistory(current.current);
    }, () => {
      // Keep the last confirmed history if the listener loses access.
    });

    return () => {
      window.removeEventListener('storage', syncTabs);
      stop();
    };
  }, [key, uid]);

  function dismiss(id) {
    const latest = readHistory(key, current.current);
    if (!Object.hasOwn(latest, id)) return;
    current.current = { ...latest, [id]: { ...latest[id], notice: null } };
    saveHistory(key, current.current);
    setHistory(current.current);
  }

  const notices = Object.entries(history)
    .filter(([, event]) => event.notice)
    .sort(([, a], [, b]) => b.notice.changedAt - a.notice.changedAt);

  return (
    <div className="meetup-update-notices" aria-live="polite">
      {notices.map(([id, event]) => (
        <div className="meetup-update-notice" key={id}>
          <div>
            {event.notice.time && event.notice.place ? 'Time and location changed for ' :
              event.notice.time ? 'Time changed for ' : 'Location changed for '}
            <Link to={'/publish/' + encodeURIComponent(id)}>{event.title}</Link>
            <NoticeDetails event={event} />
          </div>
          <button type="button" aria-label={'Dismiss update for ' + event.title} onClick={() => dismiss(id)}>
            Dismiss
          </button>
        </div>
      ))}
    </div>
  );
}
