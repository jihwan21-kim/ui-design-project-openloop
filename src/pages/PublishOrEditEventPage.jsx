import AttendanceConfirmation from '../components/AttendanceConfirmation.jsx';
import CancelEventDialog from '../components/CancelEventDialog.jsx';
import MeetupLocationPreview from '../components/MeetupLocationPreview.jsx';
import { useEffect, useState } from 'react';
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
import { directionsLinks, locationLabel } from '../data/meetupLocation.js';
import {
  activities,
  purposes,
  eventForm,
  invitationCalendar,
  validate,
} from '../data/invitation.js';
import { recommendationReason } from '../data/homeEvents.js';
import { meetupEndTime } from '../data/meetupUpdates.js';

const dateFormat = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});
const timeFormat = new Intl.DateTimeFormat(undefined, {
  hour: 'numeric',
  minute: '2-digit',
});

function formatSchedule(details, event) {
  const start = event?.startsAt?.toDate() || new Date(details.start);
  if (Number.isNaN(start.getTime())) return 'Date and time unavailable';

  const end = event?.endsAt?.toDate() || (details.end && new Date(details.end));
  const starting = dateFormat.format(start) + ' at ' + timeFormat.format(start);
  if (!end || Number.isNaN(end.getTime())) return starting;

  const ending =
    start.toDateString() === end.toDateString()
      ? timeFormat.format(end)
      : dateFormat.format(end) + ' at ' + timeFormat.format(end);
  return starting + ' – ' + ending;
}

function Detail({ label, children }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function MeetupDirections({ location }) {
  const { apple, google } = directionsLinks(location);
  return (
    <div className="meetup-map-links" role="group" aria-label="Walking directions">
      <a href={apple} target="_blank" rel="noopener noreferrer">Apple Maps</a>
      <a href={google} target="_blank" rel="noopener noreferrer">Google Maps</a>
    </div>
  );
}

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
  const [draftId, setDraftId] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [hostSettings, setHostSettings] = useState(null);
  const host = Boolean(event && event.creatorId === uid);
  useEffect(() => {
    let active = true;
    let stop;
    async function load() {
      setLoaded(false);
      setLoadError('');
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
          setForm(draft.reviewForm || draft.form);
        }
        setLoaded(true);
        return;
      }
      const ref = doc(db, 'events', eventId);
      stop = onSnapshot(
        ref,
        { includeMetadataChanges: true },
        (snapshot) => {
          if (!active || (!snapshot.exists() && snapshot.metadata.fromCache)) return;
          setEvent(snapshot.data() || null);
          setLoaded(true);
        },
        () => {
          if (active) {
            setEvent(null);
            setLoaded(true);
            setLoadError('Couldn’t open this invitation. Check your connection or access and try again.');
          }
        }
      );
    }
    load().catch(() => {
      if (active) {
        setLoaded(true);
        setLoadError('Couldn’t load the invitation. Please try again.');
      }
    });
    return () => {
      active = false;
      stop?.();
    };
  }, [eventId, attempt]);

  useEffect(() => {
    if (!host) return;
    setHostSettings(null);
    return onSnapshot(
      doc(db, 'events', eventId, 'host', 'settings'),
      { includeMetadataChanges: true },
      (snapshot) => {
        if (snapshot.exists() || !snapshot.metadata.fromCache) {
          setHostSettings({ purpose: snapshot.data()?.purpose || '' });
        }
      },
      () => setHostSettings({ error: true })
    );
  }, [eventId, host, attempt]);

  const details = event
    ? eventForm(event, (host && hostSettings?.purpose) || event.publicPurpose)
    : !eventId && form;
  const ids = event?.attendeeIds || (uid ? [uid] : []);
  const openSpots = Math.max(0, Number(details?.capacity || 0) - ids.length);
  const going = ids.includes(uid);
  const publicEvent = event?.visibility === 'public';
  const startDate = event?.startsAt?.toDate();
  const startsAt = startDate?.getTime();
  const ended = meetupEndTime(startsAt, event?.endsAt?.toMillis()) <= now;
  const attendanceKey = eventId && uid && (host || going) && ended
    ? 'openloop:attendance:' + uid + ':' + eventId + ':' + startsAt
    : '';
  const canExportCalendar = event && (host || going) && startDate;
  const matchReason = publicEvent && recommendationReason(
    startDate, event.endsAt?.toDate(), event.activity, state?.recommendation
  );

  const calendarLink = canExportCalendar
    ? 'data:text/calendar;charset=utf-8,' + encodeURIComponent(invitationCalendar(eventId, event))
    : '';

  async function copyLink() {
    const path = '/publish/' + encodeURIComponent(eventId);
    let url = new URL(path, window.location.origin);
    if (/\.(webcontainer(-api)?|stackblitz)\.io$/.test(window.location.hostname)) {
      // The preview host belongs to this WebContainer session.
      url = new URL(
        import.meta.env.VITE_STACKBLITZ_PROJECT_URL ||
          'https://stackblitz.com/github/jihwan21-kim/ui-design-project-openloop/tree/merged'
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

  const started = startsAt <= now;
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
    if (busy || (eventId && !host)) return;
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
        endsAt:
          event && form.end === eventForm(event).end
            ? event.endsAt ?? null
            : form.end
            ? Timestamp.fromDate(new Date(form.end))
            : null,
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

      <div className="invitation-heading">
        <h1>{editing && event ? 'Edit invitation' : eventId ? 'Invitation Details' : 'Review invitation'}</h1>
        {host && !editing && <span className="publication-status">Published</span>}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <p className="invitation-status" role="status">{status}</p>
      {!loaded && <p role="status">Loading invitation…</p>}
      {loadError && (
        <div className="invitation-feedback">
          <p className="error" role="alert">{loadError}</p>
          <button type="button" onClick={() => setAttempt((value) => value + 1)}>
            Try again
          </button>
        </div>
      )}
      {loaded && !loadError && !details && (
        <div className="invitation-feedback">
          <p>{eventId ? 'This invitation is no longer available.' : 'Create a meetup to review it here.'}</p>
          <Link to={eventId ? back : '/create'}>
            {eventId ? 'Browse your events' : 'Create a meetup'}
          </Link>
        </div>
      )}
      {details && !loadError &&
        (editing && form ? (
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
                  value={locationLabel(form.location)}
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
              <div className="invitation-actions">
                <button className="invitation-primary" type="submit">
                  {busy ? 'Saving…' : 'Save changes'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setError('');
                  }}
                >
                  Discard edits
                </button>
              </div>
            </fieldset>
          </form>
        ) : (
          <>
            {matchReason && <p className="invitation-match">{matchReason}</p>}
            <div className="invitation-card">
              <div className="invitation-title">
                <h2>{details.title}</h2>
                {details.activity && <span className="event-activity">{details.activity}</span>}
              </div>
              <dl className="event-facts">
                <Detail label="Date & time">{formatSchedule(details, event)}</Detail>
                <Detail label="Location">
                  {locationLabel(details.location)}
                  {eventId && details.location && (
                    <>
                      <MeetupLocationPreview location={details.location} />
                      <MeetupDirections location={details.location} />
                    </>
                  )}
                </Detail>
                {details.description && (
                  <Detail label="Description">{details.description}</Detail>
                )}
                {details.purpose && <Detail label="Meetup purpose">{details.purpose}</Detail>}
                {(host || !eventId) && (hostSettings || !eventId) && (
                  <Detail label="Purpose visibility">
                    {details.sharePurpose ? 'Visible on the public invitation' : 'Only visible to the host'}
                  </Detail>
                )}
              </dl>
            </div>
            <section className="invitation-participants" aria-labelledby="invitation-participants">
              <div className="invitation-participant-heading">
                <h2 id="invitation-participants">Participants</h2>
                <strong>{ids.length} of {details.capacity} joined</strong>
              </div>
              <p>{openSpots === 0 ? 'No spots open' : openSpots + (openSpots === 1 ? ' spot open' : ' spots open')}</p>
              {Number(details.capacity) > 0 && (
                <progress aria-hidden="true" className="invitation-capacity"
                  max={Number(details.capacity)} value={ids.length} />
              )}
              <Participants ids={ids} host={event?.creatorId || uid} uid={uid} />
            </section>
            {attendanceKey && (
              <AttendanceConfirmation key={attendanceKey} storageKey={attendanceKey} />
            )}
            {host && hostSettings?.error && (
              <div className="invitation-feedback">
                <p className="error" role="alert">Couldn’t load your private meetup settings.</p>
                <button type="button" onClick={() => setAttempt((value) => value + 1)}>
                  Try again
                </button>
              </div>
            )}
            <div className="invitation-actions">
              {host ? (
                <>
                  <button
                    className="invitation-primary"
                    type="button"
                    disabled={busy || !hostSettings || hostSettings.error}
                    onClick={() => {
                      setForm(details);
                      setEditing(true);
                      setError('');
                      setStatus('');
                    }}
                  >
                    Edit event
                  </button>
                  <button
                    className="invitation-danger"
                    type="button"
                    disabled={busy}
                    onClick={() => setCancelTitle(details.title)}
                  >
                    Cancel event
                  </button>
                </>
              ) : attendanceKey ? null : eventId ? (
                <button
                  className={going ? undefined : 'invitation-primary'}
                  type="button"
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
                <button className="invitation-primary" type="button" disabled={busy} onClick={save}>
                  {busy ? 'Publishing…' : 'Publish meetup'}
                </button>
              )}
            </div>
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
              state: { ...(fromHome ? state?.home : null), notice: 'Invitation canceled.' },
            })
          }
        />
      )}
    </section>
  );
}
