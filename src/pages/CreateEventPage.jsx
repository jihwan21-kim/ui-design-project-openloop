import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getAuth, signInAnonymously } from 'firebase/auth';
import { collection, doc, getDocFromServer } from 'firebase/firestore';
import { db } from '../firebase.js';
import {
  purposes,
  eventForm,
  localDateTime,
  validate,
} from '../data/invitation.js';
import MeetupLocationField from '../components/MeetupLocationField.jsx';
import './CreateEventPage.css';

const activityOptions = ['Lunch', 'Coffee', 'Walk between classes', 'Studying'];
const activityLabels = { 'Walk between classes': 'Walk', Studying: 'Study' };
const DESCRIPTION_LIMIT = 160;

function quickMeetup(form) {
  const activity = activityLabels[form.activity] || form.activity;
  return {
    ...form,
    title: form.title.trim() || (activity ? activity + ' near campus' : ''),
    capacity: form.capacity || '4',
    purpose: form.purpose || (['Studying', 'Library'].includes(form.activity)
      ? 'Study together'
      : 'Casual company'),
  };
}
const DRAFT_STORAGE_ERROR =
  'Couldn’t save your draft in this tab. Check browser storage and try again.';

// form.start is "YYYY-MM-DDTHH:mm". The page shows date and time as two inputs.
function splitStart(start) {
  const [date = '', time = ''] = (start || '').split('T');
  return { date, time: time.slice(0, 5) };
}

/* ---------- Icons ---------- */

const iconProps = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': 'true',
};

function ActivityIcon({ activity }) {
  if (activity === 'Lunch' || activity === 'Coffee')
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" {...iconProps}>
        <path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9Z" />
        <path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16M8 3v3M12 3v3" />
      </svg>
    );
  if (activity === 'Walk between classes')
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" {...iconProps}>
        <circle cx="13" cy="4.5" r="1.8" />
        <path d="m9 21 2.5-6 2.5 2v4M10 11l2-3 3 2 2 3M11.5 15 10 10l-3 2v3" />
      </svg>
    );
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" {...iconProps}>
      <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5v-13ZM20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5v-13Z" />
    </svg>
  );
}

function BackIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" {...iconProps} strokeWidth="2">
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" {...iconProps}>
      <rect x="4" y="5" width="16" height="15" rx="2.5" />
      <path d="M4 10h16M8.5 3v4M15.5 3v4" />
      <path d="M8 13.5h.01M12 13.5h.01M16 13.5h.01M8 17h.01M12 17h.01" strokeWidth="2.4" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" {...iconProps}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </svg>
  );
}

function PersonIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" {...iconProps} strokeWidth="1.6">
      <circle cx="12" cy="8" r="3.8" />
      <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
    </svg>
  );
}

/* ---------- Page ---------- */

export default function CreateEventPage() {
  const navigate = useNavigate();
  const [gate, setGate] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  const [draft, setDraft] = useState(null);
  const [form, setForm] = useState(() => eventForm({}));
  const [when, setWhen] = useState({ date: '', time: '' });
  const [touched, setTouched] = useState({});
  const [error, setError] = useState('');
  const [clock, setClock] = useState(() => Date.now());
  const [draftStatus, setDraftStatus] = useState('');
  const [draftError, setDraftError] = useState('');
  const [lookingUpLocation, setLookingUpLocation] = useState(false);
  const edited = useRef(false);

  useEffect(() => {
    const timer = setInterval(() => setClock(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      setGate('loading');
      setError('');
      const auth = getAuth(db.app);
      await auth.authStateReady();
      if (!active) return;
      const user = auth.currentUser || (await signInAnonymously(auth)).user;
      const profile = await getDocFromServer(doc(db, 'profiles', user.uid));
      if (!active) return;
      if (!profile.data()?.displayName?.trim() || !profile.data()?.school) {
        setGate('profile');
        return;
      }
      const key = 'openloop:draft:' + user.uid;
      let saved = null;
      try {
        const raw = sessionStorage.getItem(key);
        saved = raw ? JSON.parse(raw) : null;
      } catch {
        setDraftError('Couldn’t restore the saved draft in this tab.');
      }
      const loaded = { ...eventForm({}), ...saved?.form };
      setDraft({ key, id: saved?.id || doc(collection(db, 'events')).id });
      setForm(loaded);
      setWhen(saved?.when || splitStart(loaded.start));
      if (saved?.form) setDraftStatus('Draft restored.');
      setGate('ready');
    }
    load().catch((err) => {
      if (active) {
        setGate('error');
        setError('Couldn’t open creation. ' + (err.code || err.message));
      }
    });
    return () => {
      active = false;
    };
  }, [attempt]);

  function storeDraft(nextForm, readyForReview) {
    sessionStorage.setItem(
      draft.key,
      JSON.stringify({
        id: draft.id,
        form: nextForm,
        when,
        readyForReview,
        ...(readyForReview ? { reviewForm: quickMeetup(nextForm) } : {}),
      })
    );
  }

  // Save the draft in this tab after every edit, so a refresh keeps it.
  useEffect(() => {
    if (gate !== 'ready' || !draft || !edited.current) return;
    try {
      storeDraft(form, false);
      setDraftError('');
      setDraftStatus('Draft saved in this tab.');
    } catch {
      setDraftStatus('');
      setDraftError(DRAFT_STORAGE_ERROR);
    }
  }, [form, when, gate, draft]);

  function update(field, value) {
    edited.current = true;
    setForm((previous) => ({ ...previous, [field]: value }));
    setError('');
  }

  function setDuration(minutes) {
    const start = new Date(form.start).getTime();
    if (Number.isFinite(start)) {
      update('end', localDateTime(new Date(start + minutes * 60000)));
    }
  }

  function mark(field) {
    setTouched((previous) => ({ ...previous, [field]: true }));
  }

  function updateWhen(part, value) {
    const next = { ...when, [part]: value };
    setWhen(next);
    update('start', next.date && next.time ? next.date + 'T' + next.time : '');
  }

  const minStart = localDateTime(
    new Date((Math.floor(clock / 60000) + 1) * 60000)
  );
  const invalidDate = !(new Date(form.start).getTime() > clock);
  const readyForReview = quickMeetup(form);
  const capacity = Number(readyForReview.capacity);
  const invalidCapacity = !Number.isSafeInteger(capacity) || capacity < 1;
  const issue = lookingUpLocation
    ? 'Finding the name of your selected location…'
    : validate(readyForReview, 1);

  function review(event) {
    event.preventDefault();
    if (lookingUpLocation) return;
    const issueNow = validate(readyForReview, 1);
    if (issueNow) {
      setError(issueNow);
      return;
    }
    try {
      // The review page reads this same user-scoped key and reuses the draft ID.
      storeDraft(form, true);
      navigate('/publish');
    } catch {
      setError(DRAFT_STORAGE_ERROR);
    }
  }

  return (
    <section className="cr-page" aria-labelledby="create-title">
      <div className="cr-topbar">
        <span className="cr-topbar-label">New loop</span>
        <button
          type="button"
          className="cr-back"
          aria-label="Go back"
          onClick={() => navigate(-1)}
        >
          <BackIcon />
        </button>
      </div>

      <header className="cr-header">
        <p className="cr-eyebrow">Create an invitation</p>
        <h1 id="create-title">What’s the plan?</h1>
        <p className="cr-subtitle">Turn a free block into an easy meetup.</p>
      </header>

      {gate === 'loading' && (
        <p className="cr-status" role="status">
          Checking your profile…
        </p>
      )}
      {error && (
        <p role="alert" className="cr-error">
          {error}
        </p>
      )}
      {gate === 'error' && (
        <button
          className="cr-secondary"
          onClick={() => setAttempt((n) => n + 1)}
        >
          Try again
        </button>
      )}
      {gate === 'profile' && (
        <div className="cr-gate">
          <span className="cr-gate-icon">
            <PersonIcon />
          </span>
          <h2>Set up your profile first</h2>
          <p>
            A profile gives classmates a little context before they join your
            invitation.
          </p>
          <Link className="cr-primary" to="/profile">
            Set up profile <span aria-hidden="true">⟶</span>
          </Link>
        </div>
      )}

      {gate === 'ready' && (
        <form onSubmit={review} className="cr-form" noValidate>
          {/* ---------- Activity ---------- */}
          <fieldset className="cr-block">
            <legend className="cr-visually-hidden">Activity (required)</legend>
            <div className="cr-block-head" aria-hidden="true">
              <div>
                <h2>Activity</h2>
                <p>What are you up for?</p>
              </div>
              <span className="cr-required">Required</span>
            </div>
            <div className="cr-chips cr-chips-4">
              {activityOptions.map((option) => {
                const selected = form.activity === option;
                return (
                  <button
                    type="button"
                    key={option}
                    className="cr-chip"
                    aria-pressed={selected}
                    onClick={() => update('activity', option)}
                  >
                    {selected && <ActivityIcon activity={option} />}
                    {activityLabels[option] || option}
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* ---------- Details ---------- */}
          <div className="cr-block">
            <fieldset className="cr-field cr-fieldset">
              <legend className="cr-label">
                Date &amp; time <span className="cr-tag">Required</span>
              </legend>
              <div className="cr-datetime">
                <span className="cr-icon-input">
                  <CalendarIcon />
                  <input
                    type="date"
                    aria-label="Date"
                    required
                    min={minStart.slice(0, 10)}
                    value={when.date}
                    aria-invalid={touched.start && invalidDate}
                    onBlur={() => mark('start')}
                    onChange={(e) => updateWhen('date', e.target.value)}
                  />
                </span>
                <span className="cr-icon-input">
                  <ClockIcon />
                  <input
                    type="time"
                    aria-label="Time"
                    required
                    value={when.time}
                    aria-invalid={touched.start && invalidDate}
                    onBlur={() => mark('start')}
                    onChange={(e) => updateWhen('time', e.target.value)}
                  />
                </span>
              </div>
              {touched.start && invalidDate && (
                <small className="cr-field-error">
                  Choose a future date and time.
                </small>
              )}
            </fieldset>

            <fieldset className="cr-field cr-fieldset">
              <legend className="cr-label">
                End time <span className="cr-tag">Optional</span>
              </legend>
              <span className="cr-icon-input">
                <ClockIcon />
                <input
                  type="datetime-local"
                  aria-label="End date and time"
                  value={form.end}
                  min={form.start || undefined}
                  onChange={(e) => update('end', e.target.value)}
                />
              </span>
              <div className="cr-durations" role="group" aria-label="Meetup length">
                {[30, 60, 90].map((minutes) => (
                  <button
                    key={minutes}
                    type="button"
                    className="cr-duration"
                    disabled={invalidDate}
                    onClick={() => setDuration(minutes)}
                  >
                    {minutes} min
                  </button>
                ))}
              </div>
              {invalidDate && (
                <small className="cr-help-small">
                  Choose a future start time to use a shortcut.
                </small>
              )}
            </fieldset>

            <div className="cr-field cr-location">
              <MeetupLocationField
                value={form.location}
                onChange={(value) => update('location', value)}
                onLookupChange={setLookingUpLocation}
                onBlur={() => mark('location')}
                error={
                  touched.location && !form.location.trim()
                    ? 'Enter a meeting place.'
                    : ''
                }
              />
            </div>

          </div>

          <details className="cr-block quick-create-options">
            <summary>More options</summary>
            <p className="cr-help-small">
              OpenLoop suggests a title and purpose and sets the group size to 4.
            </p>
            <label className="cr-field">
              <span className="cr-label">
                Meetup title
              </span>
              <input
                value={form.title}
                placeholder={readyForReview.title || 'Choose an activity for a suggested title'}
                onChange={(e) => update('title', e.target.value)}
              />
            </label>

            <label className="cr-field">
              <span className="cr-label">
                Description <span className="cr-tag">Optional</span>
              </span>
              <span className="cr-textarea">
                <textarea
                  rows={3}
                  maxLength={DESCRIPTION_LIMIT}
                  placeholder="Grab lunch and meet someone new between classes."
                  value={form.description}
                  onChange={(e) => update('description', e.target.value)}
                />
                <span className="cr-counter" aria-hidden="true">
                  {form.description.length}/{DESCRIPTION_LIMIT}
                </span>
              </span>
            </label>

            <label className="cr-field">
              <span className="cr-label">
                Group size
              </span>
              <span className="cr-suffix-input">
                <input
                  type="number"
                  min="1"
                  step="1"
                  inputMode="numeric"
                  value={form.capacity}
                  placeholder="4"
                  aria-describedby="cr-capacity-note"
                  aria-invalid={touched.capacity && invalidCapacity}
                  onBlur={() => mark('capacity')}
                  onChange={(e) => update('capacity', e.target.value)}
                />
                <span id="cr-capacity-note" className="cr-suffix">
                  Including you
                </span>
              </span>
              {touched.capacity && invalidCapacity && (
                <small className="cr-field-error">
                  Enter a positive whole number.
                </small>
              )}
            </label>

            <fieldset className="cr-field cr-fieldset">
              <legend className="cr-visually-hidden">
                Meetup purpose
              </legend>
              <div className="cr-block-head" aria-hidden="true">
                <div>
                  <h2>Meetup purpose</h2>
                  <p>Set a shared expectation</p>
                </div>
              </div>
              <div className="cr-chips cr-chips-2">
                {purposes.map((option) => (
                  <button
                    type="button"
                    key={option}
                    className="cr-chip"
                    aria-pressed={readyForReview.purpose === option}
                    onClick={() => update('purpose', option)}
                  >
                    {option}
                  </button>
                ))}
              </div>

              <label className="cr-switch-row">
                <span>
                  <strong>Show meetup purpose</strong>
                  <span>
                    People who see the invitation can see why you’re meeting.
                    Contact details stay private.
                  </span>
                </span>
                <span className="cr-switch">
                  <input
                    type="checkbox"
                    role="switch"
                    checked={form.sharePurpose}
                    onChange={(e) => update('sharePurpose', e.target.checked)}
                  />
                  <span className="cr-switch-track" aria-hidden="true" />
                </span>
              </label>
            </fieldset>
          </details>

          <button
            type="submit"
            className="cr-primary cr-submit"
            disabled={Boolean(issue)}
            aria-describedby={issue ? 'cr-submit-hint' : undefined}
          >
            Review &amp; publish <span aria-hidden="true">⟶</span>
          </button>
          {issue && (
            <p id="cr-submit-hint" className="cr-hint">
              {issue}
            </p>
          )}
          {draftError && (
            <p className="cr-error" role="alert">
              {draftError}
            </p>
          )}
          <p className="cr-draft-status" role="status">
            {draftStatus}
          </p>
        </form>
      )}
    </section>
  );
}
