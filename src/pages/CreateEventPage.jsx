import { useEffect, useId, useState } from 'react';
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

const activityLabels = { 'Walk between classes': 'Walk', Studying: 'Study' };
const campusLocations = ['Diana Center Café', 'Butler Library', 'College Walk'];
const draftStorageError = 'Couldn’t save your draft in this tab. Check browser storage and try again.';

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

function Choices({ title, options, labels = {}, value, onChange }) {
  const heading = useId();
  return (
    <fieldset className="form-section" aria-labelledby={heading}>
      <h2 id={heading} className="form-group-title">{title}</h2>
      <div className="choice-group">
        {options.map((option) => (
          <button
            type="button"
            key={option}
            aria-pressed={option === value}
            onClick={() => onChange(option)}
          >
            {labels[option] || option}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export default function CreateEventPage() {
  const navigate = useNavigate();
  const [gate, setGate] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  const [draft, setDraft] = useState(null);
  const [form, setForm] = useState(() => eventForm({}));
  const [touched, setTouched] = useState({});
  const [draftStatus, setDraftStatus] = useState('');
  const [draftError, setDraftError] = useState('');
  const [error, setError] = useState('');
  const [clock, setClock] = useState(() => Date.now());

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
      let saved;
      try {
        const raw = sessionStorage.getItem(key);
        saved = raw ? JSON.parse(raw) : null;
      } catch {
        setDraftError('Couldn’t restore the saved draft in this tab.');
      }
      setDraft({ key, id: saved?.id || doc(collection(db, 'events')).id });
      setForm({ ...eventForm({}), ...(saved?.input || saved?.form) });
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

  function storeDraft(nextForm, input) {
    sessionStorage.setItem(draft.key, JSON.stringify({
      id: draft.id,
      form: nextForm,
      input,
      readyForReview: Boolean(input),
    }));
  }

  function update(field, value) {
    const nextForm = { ...form, [field]: value };
    setForm(nextForm);
    setError('');
    try {
      storeDraft(nextForm);
      setDraftError('');
      setDraftStatus('Draft saved in this tab.');
    } catch {
      setDraftStatus('');
      setDraftError(draftStorageError);
    }
  }

  function mark(field) {
    setTouched((previous) => ({ ...previous, [field]: true }));
  }

  const invalidDate = !(new Date(form.start).getTime() > clock);
  const readyToReview = quickMeetup(form);
  const invalidCapacity =
    !Number.isSafeInteger(Number(readyToReview.capacity)) || Number(readyToReview.capacity) < 1;
  const issue = validate(readyToReview, 1);
  function review(event) {
    event.preventDefault();
    const issueNow = validate(readyToReview, 1);
    if (issueNow) {
      setError(issueNow);
      return;
    }
    try {
      // The review page reads the same user-scoped draft with the defaults applied.
      storeDraft(readyToReview, form);
      navigate('/publish');
    } catch {
      setError(draftStorageError);
    }
  }

  return (
    <section className="create-meetup">
      <header className="design-page-heading">
        <h1>Create a Meetup</h1>
        {gate === 'ready' && <p>Choose an activity, time, and place. OpenLoop fills in the rest.</p>}
      </header>
      {gate === 'loading' && <p role="status">Checking your profile…</p>}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {gate === 'error' && (
        <button onClick={() => setAttempt((n) => n + 1)}>Try again</button>
      )}
      {gate === 'profile' && (
        <>
          <p>Set up your profile first.</p>
          <Link to="/profile">Set up profile</Link>
        </>
      )}
      {gate === 'ready' && (
        <>
          <form onSubmit={review} className="create-fields">
            <Choices
              title="Activity (required)"
              options={['Lunch', 'Coffee', 'Walk between classes', 'Studying']}
              labels={activityLabels}
              value={form.activity}
              onChange={(value) => update('activity', value)}
            />
            <label className="form-field">
              Date and time (required)
              <input
                type="datetime-local"
                required
                min={localDateTime(
                  new Date((Math.floor(clock / 60000) + 1) * 60000)
                )}
                value={form.start}
                onBlur={() => mark('start')}
                onInput={(e) => update('start', e.target.value)}
              />
              {touched.start && invalidDate && (
                <small className="error">Choose a future date and time.</small>
              )}
            </label>
            <label className="form-field">
              Location (required)
              <input
                list="campus-locations"
                placeholder="Diana Center Café"
                required
                value={form.location}
                onBlur={() => mark('location')}
                onChange={(e) => update('location', e.target.value)}
              />
              {touched.location && !form.location.trim() && (
                <small className="error">Enter a meeting place.</small>
              )}
            </label>
            <datalist id="campus-locations">
              {campusLocations.map((place) => (
                <option key={place} value={place} />
              ))}
            </datalist>
            <details className="quick-create-options">
              <summary>More options</summary>
              <div className="quick-create-extra">
                <label className="form-field">
                  Meetup title
                  <input
                    value={form.title}
                    placeholder={readyToReview.title || 'Choose an activity for a suggested title'}
                    onChange={(e) => update('title', e.target.value)}
                  />
                  <small>Leave blank to use the suggested title.</small>
                </label>
                <label className="form-field">
                  Description (optional)
                  <textarea
                    rows={3}
                    maxLength={160}
                    value={form.description}
                    onChange={(e) => update('description', e.target.value)}
                  />
                  <small>{form.description.length} / 160 characters</small>
                </label>
                <label className="form-field">
                  Capacity
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={form.capacity}
                    placeholder="4"
                    onBlur={() => mark('capacity')}
                    onChange={(e) => update('capacity', e.target.value)}
                  />
                  <small>Defaults to 4 people, including you.</small>
                  {touched.capacity && invalidCapacity && (
                    <small className="error">Enter a positive whole number.</small>
                  )}
                </label>
                <Choices
                  title="Meetup purpose"
                  options={purposes}
                  value={readyToReview.purpose}
                  onChange={(value) => update('purpose', value)}
                />
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    role="switch"
                    checked={form.sharePurpose}
                    onChange={(e) => update('sharePurpose', e.target.checked)}
                  />
                  Show purpose on the public invitation
                </label>
              </div>
            </details>
            {draftError && <p className="error" role="alert">{draftError}</p>}
            <p className="draft-status" role="status">{draftStatus}</p>
            <button
              type="submit"
              className="save-button"
              disabled={Boolean(issue)}
            >
              Review &amp; Publish Meetup
            </button>
          </form>
        </>
      )}
    </section>
  );
}
