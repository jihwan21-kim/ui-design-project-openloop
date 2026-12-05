import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../firebase.js';
import { updateMeetupNotices } from '../data/meetupUpdates.js';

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
      {notices.map(([id, { title, notice }]) => (
        <div className="meetup-update-notice" key={id}>
          <span>
            {notice.time && notice.place ? 'Time and location changed for ' :
              notice.time ? 'Time changed for ' : 'Location changed for '}
            <Link to={'/publish/' + encodeURIComponent(id)}>{title}</Link>
          </span>
          <button type="button" aria-label={'Dismiss update for ' + title} onClick={() => dismiss(id)}>
            Dismiss
          </button>
        </div>
      ))}
    </div>
  );
}
