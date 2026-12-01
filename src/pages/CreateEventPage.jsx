import { useEffect, useState } from 'react';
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

function Choices({ legend, options, labels = {}, value, onChange }) {
  return (
    <fieldset className="form-section">
      <legend>{legend} (required)</legend>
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
      const raw = sessionStorage.getItem(key);
      const saved = raw ? JSON.parse(raw) : null;
      setDraft({ key, id: saved?.id || doc(collection(db, 'events')).id });
      setForm({ ...eventForm({}), ...saved?.form });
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

  function update(field, value) {
    setForm((previous) => ({ ...previous, [field]: value }));
    setError('');
  }

  function mark(field) {
    setTouched((previous) => ({ ...previous, [field]: true }));
  }

  const invalidDate = !(new Date(form.start).getTime() > clock);
  const invalidCapacity =
    !Number.isSafeInteger(Number(form.capacity)) || Number(form.capacity) < 1;
  const issue = validate(form, 1);

  function setDuration(minutes) {
    const start = new Date(form.start).getTime();
    if (Number.isFinite(start)) {
      update('end', localDateTime(new Date(start + minutes * 60000)));
    }
  }
  function review(event) {
    event.preventDefault();
    const issueNow = validate(form, 1);
    if (issueNow) {
      setError(issueNow);
      return;
    }
    try {
      // PublishPage consumes this same user-scoped key and reuses the draft ID.
      sessionStorage.setItem(draft.key, JSON.stringify({ id: draft.id, form }));
      navigate('/publish');
    } catch {
      setError(
        'Couldn’t keep this draft in the tab. Check browser storage and try again.'
      );
    }
  }

  return (
    <section className="create-meetup">
      <header className="meetup-heading">
        <h1>Create a Meetup</h1>
        <p>Turn a free block into an easy plan.</p>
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
          <Link className="primary-action" to="/profile">Set up profile</Link>
        </>
      )}
      {gate === 'ready' && (
          <form onSubmit={review} className="create-fields">
            <Choices
              legend="Activity"
              options={['Lunch', 'Coffee', 'Walk between classes', 'Studying']}
              labels={activityLabels}
              value={form.activity}
              onChange={(value) => update('activity', value)}
            />
            <label className="form-field">
              Meetup title (required)
              <input
                required
                value={form.title}
                placeholder="Lunch near campus"
                onBlur={() => mark('title')}
                onChange={(e) => update('title', e.target.value)}
              />
              {touched.title && !form.title.trim() && (
                <small className="error">Enter a meetup title.</small>
              )}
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
              Date and time (required)
              <input
                type="datetime-local"
                required
                min={localDateTime(
                  new Date((Math.floor(clock / 60000) + 1) * 60000)
                )}
                value={form.start}
                onBlur={() => mark('start')}
                onChange={(e) => update('start', e.target.value)}
              />
              {touched.start && invalidDate && (
                <small className="error">Choose a future date and time.</small>
              )}
            </label>
            <fieldset className="form-section meetup-duration">
              <legend>End time (optional)</legend>
              <label className="form-field">
                End date and time
                <input
                  type="datetime-local"
                  value={form.end}
                  onChange={(e) => update('end', e.target.value)}
                />
              </label>
              <div className="choice-group" role="group" aria-label="Meetup duration">
                {[30, 60, 90].map((minutes) => (
                  <button
                    key={minutes}
                    type="button"
                    disabled={invalidDate}
                    onClick={() => setDuration(minutes)}
                  >
                    {minutes} min
                  </button>
                ))}
              </div>
              {invalidDate && <small>Choose a future start time to use a shortcut.</small>}
            </fieldset>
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
            <label className="form-field">
              Capacity (required)
              <input
                type="number"
                required
                min="1"
                step="1"
                value={form.capacity}
                onBlur={() => mark('capacity')}
                onChange={(e) => update('capacity', e.target.value)}
              />
              <small>Group size includes you, the host.</small>
              {touched.capacity && invalidCapacity && (
                <small className="error">Enter a positive whole number.</small>
              )}
            </label>
            <Choices
              legend="Meetup purpose"
              options={purposes}
              value={form.purpose}
              onChange={(value) => update('purpose', value)}
            />
            <label className="checkbox-row">
              <input
                type="checkbox"
                role="switch"
                checked={form.sharePurpose}
                onChange={(e) => update('sharePurpose', e.target.checked)}
              />{' '}
              Show purpose on the public invitation
            </label>
            {issue && (
              <p id="meetup-review-hint" className="meetup-review-hint">
                {issue}
              </p>
            )}
            <button
              type="submit"
              className="save-button"
              disabled={Boolean(issue)}
              aria-describedby={issue ? 'meetup-review-hint' : undefined}
            >
              Review &amp; Publish Meetup
            </button>
          </form>
      )}
    </section>
  );
}
