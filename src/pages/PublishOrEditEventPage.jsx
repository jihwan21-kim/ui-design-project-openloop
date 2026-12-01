import CancelEventDialog from '../components/CancelEventDialog.jsx';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { getAuth, signInAnonymously } from 'firebase/auth';
import {
  arrayRemove,
  arrayUnion,
  updateDoc,
  doc,
  getDoc,
  onSnapshot,
  Timestamp,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase.js';
import {
  activities,
  purposes,
  eventForm,
  invitationCalendar,
  validate,
} from '../data/invitation.js';
import { recommendationReason } from '../data/homeEvents.js';

function Participants({ ids, host, uid }) {
  const [names, setNames] = useState({});
  const key = JSON.stringify(ids);
  useEffect(() => {
    let active = true;
    Promise.all(
      JSON.parse(key)
        .filter((id) => id !== uid)
        .map(async (id) => {
          try {
            const profile = await getDoc(doc(db, 'publicProfiles', id));
            return [id, profile.data()?.displayName || 'OpenLoop member'];
          } catch {
            return [id, 'OpenLoop member'];
          }
        })
    ).then((entries) => {
      if (active) setNames(Object.fromEntries(entries));
    });
    return () => {
      active = false;
    };
  }, [key, uid]);
  return (
    <ul className="event-roster">
      {ids.map((id) => {
        const name = id === uid ? 'You' : names[id] || 'OpenLoop member';
        return (
          <li key={id}>
            <span className="event-initial" aria-hidden="true">
              {name.slice(0, 1)}
            </span>
            <span>{name}</span>
            {id === host && <small>Host</small>}
          </li>
        );
      })}
    </ul>
  );
}

export default function PublishOrEditEventPage() {
  const { eventId } = useParams();
  return <Invitation key={eventId || 'draft'} eventId={eventId} />;
}

function Invitation({ eventId }) {
  const navigate = useNavigate();
  const { state } = useLocation();
  const fromHome = state?.from === '/';
  const back = fromHome ? '/' : '/events' + (state?.calendarSearch || '');
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);
  const [uid, setUid] = useState('');
  const [event, setEvent] = useState(null);
  const [form, setForm] = useState(null);
  const [editing, setEditing] = useState(false);
  const [cancelTitle, setCancelTitle] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [shareUrl, setShareUrl] = useState('');
  const savedPurpose = useRef('');
  const [draftId, setDraftId] = useState('');
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let active = true;
    let stop;
    async function load() {
      const auth = getAuth(db.app);
      await auth.authStateReady();
      if (!active) return;
      const user = auth.currentUser || (await signInAnonymously(auth)).user;
      if (!active) return;
      setUid(user.uid);
      if (!eventId) {
        const draft = JSON.parse(
          sessionStorage.getItem('openloop:draft:' + user.uid) || 'null'
        );
        if (draft?.id && draft.form && draft.readyForReview !== false) {
          setDraftId(draft.id);
          setForm(draft.form);
        }
        setLoaded(true);
        return;
      }
      const ref = doc(db, 'events', eventId);
      stop = onSnapshot(
        ref,
        (snapshot) => {
          if (!active) return;
          const data = snapshot.data();
          if (!data) {
            setEvent(null);
            setForm(null);
            setLoaded(true);
            setError('This invitation is no longer available.');
            return;
          }
          setEvent(data);
          setLoaded(true);
        },
        (err) => {
          if (active) {
            setEvent(null);
            setForm(null);
            setLoaded(true);
            setError(
              'This invitation could not be opened. It may have been canceled.'
            );
          }
        }
      );
    }
    load().catch((err) => {
      if (active) {
        setLoaded(true);
        setError(err.message);
      }
    });
    return () => {
      active = false;
      stop?.();
    };
  }, [eventId]);

  useEffect(() => {
    if (!event || editing) return;
    if (event.creatorId !== uid) {
      setForm(eventForm(event, event.publicPurpose));
      return;
    }
    let active = true;
    getDoc(doc(db, 'events', eventId, 'host', 'settings'))
      .then((snap) => {
        if (active) {
          savedPurpose.current =
            snap.data()?.purpose || event.publicPurpose || '';
          setForm(eventForm(event, savedPurpose.current));
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [event, eventId, editing, uid]);

  const ids = event?.attendeeIds || (uid ? [uid] : []);
  const host = Boolean(event && event.creatorId === uid);
  const going = ids.includes(uid);
  const publicEvent = event?.visibility === 'public';
  const startDate = event?.startsAt?.toDate();
  const canExportCalendar = event && (host || going) && startDate;
  const matchReason = publicEvent && recommendationReason(startDate, event.activity, state?.recommendation);

  const calendarLink = canExportCalendar
    ? 'data:text/calendar;charset=utf-8,' + encodeURIComponent(invitationCalendar(eventId, event))
    : '';

  async function copyLink() {
    const path = '/publish/' + encodeURIComponent(eventId);
    let url = new URL(path, window.location.origin);
    if (window.location.hostname.endsWith('.webcontainer.io')) {
      // The preview host belongs to this WebContainer session.
      url = new URL(
        import.meta.env.VITE_STACKBLITZ_PROJECT_URL ||
          'https://stackblitz.com/github/jihwan21-kim/ui-design-project-openloop'
      );
      url.searchParams.set('initialpath', path);
    }
    setShareUrl(url.href);
    try {
      await navigator.clipboard.writeText(url.href);
      setStatus('Invitation link copied.');
    } catch {
      setStatus('Select and copy the invitation link below.');
    }
  }

  const started = event?.startsAt?.toMillis() <= now;
  const full = event && ids.length >= event.capacity;
  async function changeRsvp() {
    if (!event || host || busy || started || (!going && full)) return;
    setBusy(true);
    setError('');
    setStatus('');
    try {
      await updateDoc(doc(db, 'events', eventId), {
        attendeeIds: going ? arrayRemove(uid) : arrayUnion(uid),
      });
      setStatus(going ? 'RSVP canceled.' : 'You’re going.');
    } catch (err) {
      setError('Couldn’t update your RSVP. ' + (err.code || err.message));
    } finally {
      setBusy(false);
    }
  }
  function update(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setError('');
  }
  async function save() {
    if (eventId && !host) return;
    const issue = validate(form, ids.length, event && eventForm(event).start);
    if (issue) {
      setError(issue);
      return;
    }
    setBusy(true);
    setError('');
    setStatus('');
    try {
      const id = eventId || draftId;
      const ref = doc(db, 'events', id);
      const fields = {
        title: form.title.trim(),
        location: form.location.trim(),
        description: form.description.trim(),
        activity: form.activity,
        startsAt:
          event && form.start === eventForm(event).start
            ? event.startsAt
            : Timestamp.fromDate(new Date(form.start)),
        endsAt: form.end ? Timestamp.fromDate(new Date(form.end)) : null,
        capacity: Number(form.capacity),
        publicPurpose: form.sharePurpose ? form.purpose : '',
      };
      const batch = writeBatch(db);
      if (eventId) batch.update(ref, fields);
      else
        batch.set(ref, {
          ...fields,
          creatorId: uid,
          attendeeIds: [uid],
          visibility: 'public',
        });
      batch.set(doc(ref, 'host', 'settings'), { purpose: form.purpose });
      await batch.commit();
      if (!eventId) {
        sessionStorage.removeItem('openloop:draft:' + uid);
        navigate('/publish/' + id, { replace: true });
      } else {
        setEditing(false);
        setStatus('Changes saved.');
      }
    } catch (err) {
      setError('Couldn’t save the invitation. ' + (err.code || err.message));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="invitation">
      <Link
        className="back-link"
        to={eventId ? back : '/create'}
        state={fromHome ? state?.home : null}
      >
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
          <path d="m14 6-6 6 6 6" />
        </svg>
        {eventId
          ? fromHome
            ? 'Back to Home'
            : 'Back to Calendar'
          : 'Back to creation'}
      </Link>

      {host && <p className="publication-status">Event is published</p>}
      <h1>{eventId ? event?.title || 'Event details' : 'Review invitation'}</h1>
      {error && <p role="alert">{error}</p>}
      <p role="status">{status}</p>
      {!form && !error && (
        <p>
          {loaded && !eventId
            ? 'Create a meetup to review it here.'
            : 'Loading invitation…'}
        </p>
      )}
      {form &&
        (editing ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            <fieldset disabled={busy} className="invitation-fields">
              <label>
                Meetup title
                <input
                  required
                  value={form.title}
                  onChange={(e) => update('title', e.target.value)}
                />
              </label>
              <label>
                Activity
                <select
                  required
                  value={form.activity}
                  onChange={(e) => update('activity', e.target.value)}
                >
                  <option value="">Choose activity</option>
                  {activities.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <label>
                Start
                <input
                  type="datetime-local"
                  required
                  value={form.start}
                  onChange={(e) => update('start', e.target.value)}
                />
              </label>
              <label>
                End (optional)
                <input
                  type="datetime-local"
                  value={form.end}
                  onChange={(e) => update('end', e.target.value)}
                />
              </label>
              <label>
                Location
                <input
                  required
                  value={form.location}
                  onChange={(e) => update('location', e.target.value)}
                />
              </label>
              <label>
                Description
                <textarea
                  maxLength={160}
                  value={form.description}
                  onChange={(e) => update('description', e.target.value)}
                />
              </label>
              <label>
                Capacity
                <input
                  type="number"
                  required
                  min={ids.length || 1}
                  step="1"
                  value={form.capacity}
                  onChange={(e) => update('capacity', e.target.value)}
                />
              </label>
              <label>
                Meetup purpose
                <select
                  required
                  value={form.purpose}
                  onChange={(e) => update('purpose', e.target.value)}
                >
                  <option value="">Choose purpose</option>
                  {purposes.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={form.sharePurpose}
                  onChange={(e) => update('sharePurpose', e.target.checked)}
                />{' '}
                Show meetup purpose on the public invitation
              </label>
              <button>{busy ? 'Saving…' : 'Save changes'}</button>
              <button
                type="button"
                onClick={() => {
                  setForm(eventForm(event, savedPurpose.current));
                  setEditing(false);
                  setError('');
                }}
              >
                Discard edits
              </button>
            </fieldset>
          </form>
        ) : (
          <>
            {matchReason && <p className="invitation-match">{matchReason}</p>}
            <p className="event-activity">{form.activity}</p>
            <dl className="event-facts">
              {Object.entries({
                ...(!eventId && { 'Meetup title': form.title }),
                Date: new Date(form.start).toLocaleDateString(undefined, {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                }),
                Time: new Date(form.start).toLocaleTimeString(undefined, {
                  hour: 'numeric',
                  minute: '2-digit',
                }),
                Location: form.location,
                'The plan': form.description,
                'Meetup purpose':
                  host || !eventId ? form.purpose : event?.publicPurpose,
                Visibility:
                  host || !eventId
                    ? form.sharePurpose
                      ? 'Shared'
                      : 'Private'
                    : '',
              })
                .filter(([, value]) => value)
                .map(([label, value]) => (
                  <div
                    key={label}
                    className={
                      ['Location', 'The plan', 'Meetup title'].includes(label)
                        ? 'event-wide'
                        : undefined
                    }
                  >
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
            </dl>
            <h2>Participants</h2>
            <p>
              {ids.length} of {form.capacity} joined ·{' '}
              {Math.max(0, Number(form.capacity) - ids.length)} spots open
            </p>
            <Participants ids={ids} host={event?.creatorId || uid} uid={uid} />
            {host ? (
              <>
                <button
                  disabled={busy}
                  onClick={() => {
                    setEditing(true);
                    setStatus('');
                  }}
                >
                  Edit invitation
                </button>{' '}
                <button
                  disabled={busy}
                  onClick={() => setCancelTitle(form.title)}
                >
                  Cancel invitation
                </button>
              </>
            ) : eventId ? (
              <button
                disabled={busy || started || (!going && full)}
                onClick={changeRsvp}
              >
                {busy
                  ? 'Updating RSVP…'
                  : started
                  ? 'Event has started'
                  : going
                  ? 'Cancel my RSVP'
                  : full
                  ? 'Event full'
                  : 'Join event'}
              </button>
            ) : (
              <button disabled={busy} onClick={save}>
                {busy ? 'Publishing…' : 'Publish meetup'}
              </button>
            )}
            {(canExportCalendar || publicEvent) && (
              <div className="invitation-actions invitation-utilities">
                {calendarLink && (
                  <a className="invitation-download" href={calendarLink} download="openloop-meetup.ics">
                    Add to calendar
                  </a>
                )}
                {publicEvent && <button type="button" onClick={copyLink}>Copy link</button>}
              </div>
            )}
            {publicEvent && shareUrl && (
              <label className="form-field invitation-share-link">
                Public invitation link
                <input readOnly value={shareUrl} onFocus={(event) => event.target.select()} />
              </label>
            )}
          </>
        ))}
      {cancelTitle !== null && (
        <CancelEventDialog
          eventId={eventId}
          title={cancelTitle}
          onKeep={() => setCancelTitle(null)}
          onCanceled={() =>
            navigate(back, {
              replace: true,
              state: { ...state?.home, notice: 'Invitation canceled.' },
            })
          }
        />
      )}
    </section>
  );
}
