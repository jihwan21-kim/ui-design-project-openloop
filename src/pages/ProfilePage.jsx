import { useEffect, useRef, useState } from 'react';
import { useBlocker, useNavigate } from 'react-router-dom';
import { getAuth, signInAnonymously } from 'firebase/auth';
import { doc, getDocFromServer, writeBatch } from 'firebase/firestore';
import { db } from '../firebase.js';
import {
  degrees,
  emptyProfile,
  interests,
  makeThumbnail,
  publicProfile,
  readProfile,
  schools,
  statuses,
} from '../data/profile.js';
import './ProfilePage.css';

const BIO_LIMIT = 240;

function VisibilitySwitch({ label, checked, onChange }) {
  return (
    <label className="pf-switch">
      <span className="pf-switch-text" aria-hidden="true">
        {checked ? 'Public' : 'Private'}
      </span>
      <input
        type="checkbox"
        role="switch"
        aria-label={`Make ${label.toLowerCase()} public`}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="pf-switch-track" aria-hidden="true" />
    </label>
  );
}

function Modal({ title, children, onCancel }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="profile-dialog pf-dialog"
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
    >
      <h2>{title}</h2>
      {children}
    </dialog>
  );
}

function WelcomeDialog({ name, close, createInvitation, goHome }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="pf-welcome"
      aria-labelledby="pf-welcome-title"
      aria-describedby="pf-welcome-text"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <button
        type="button"
        className="pf-welcome-close"
        aria-label="Close"
        onClick={close}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </button>
      <span className="pf-welcome-check" aria-hidden="true">
        <svg
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m5 12.5 4.5 4.5L19 7.5" />
        </svg>
      </span>
      <p className="pf-welcome-eyebrow">Profile saved</p>
      <h2 id="pf-welcome-title">
        Welcome to the loop{name ? ', ' + name : ''}.
      </h2>
      <p id="pf-welcome-text" className="pf-welcome-text">
        You’re ready to turn your next free block into something social.
      </p>
      <button
        type="button"
        className="pf-welcome-primary"
        onClick={createInvitation}
      >
        Create your first invitation <span aria-hidden="true">⟶</span>
      </button>
      <button type="button" className="pf-welcome-secondary" onClick={goHome}>
        Back to home
      </button>
    </dialog>
  );
}

function PersonIcon() {
  return (
    <svg
      width="44"
      height="44"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="8" r="3.8" />
      <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
    </svg>
  );
}

function PencilIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 20h4L19 9l-4-4L4 16v4Z" />
      <path d="m13.5 6.5 4 4" />
    </svg>
  );
}

function ChevronDown() {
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

export default function ProfilePage() {
  const navigate = useNavigate();
  const photoInput = useRef(null);
  const [uid, setUid] = useState('');
  const [form, setForm] = useState(emptyProfile);
  const [saved, setSaved] = useState(emptyProfile);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [showEventPrompt, setShowEventPrompt] = useState(false);

  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  const busy = saving || processingPhoto;
  const valid = Boolean(form.displayName.trim() && form.school);
  const blocker = useBlocker(dirty || busy);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const auth = getAuth(db.app);
        await auth.authStateReady();
        if (!active) return;

        const user = auth.currentUser ?? (await signInAnonymously(auth)).user;
        const snapshot = await getDocFromServer(doc(db, 'profiles', user.uid));
        if (!active) return;

        const profile = readProfile(snapshot.data());
        setForm(profile);
        setSaved(profile);
        setUid(user.uid);
      } catch (err) {
        if (active)
          setError(`Couldn’t load profile. ${err.code ?? err.message}`);
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!dirty && !busy) return;

    function warnBeforeUnload(event) {
      event.preventDefault();
      event.returnValue = '';
    }

    window.addEventListener('beforeunload', warnBeforeUnload);
    return () => window.removeEventListener('beforeunload', warnBeforeUnload);
  }, [dirty, busy]);

  function update(field, value) {
    setForm((previous) => ({ ...previous, [field]: value }));
    setMessage('');
    setError('');
  }

  function toggleChoice(field, value) {
    const selected = form[field];
    update(
      field,
      selected.includes(value)
        ? selected.filter((item) => item !== value)
        : [...selected, value]
    );
  }

  function visibilitySwitch(field, label) {
    return (
      <VisibilitySwitch
        label={label}
        checked={form.visibility[field]}
        onChange={(checked) =>
          update('visibility', { ...form.visibility, [field]: checked })
        }
      />
    );
  }

  async function selectPhoto(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setProcessingPhoto(true);
    setMessage('');
    try {
      update('photo', await makeThumbnail(file));
    } catch {
      setError('Couldn’t open that image. Try a JPG or PNG.');
    } finally {
      setProcessingPhoto(false);
    }
  }

  async function save(leaveAfterSave = false) {
    if (!uid || !valid || busy) return;

    const next = {
      ...form,
      displayName: form.displayName.trim(),
      bio: form.bio.trim(),
    };
    const firstSetup = !saved.school;
    setSaving(true);
    setError('');
    setMessage('');

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'profiles', uid), next);
      batch.set(doc(db, 'publicProfiles', uid), publicProfile(next));
      await batch.commit();

      setSaved(next);
      setForm(next);
      setMessage('Profile saved.');

      if (leaveAfterSave) blocker.proceed();
      else if (firstSetup) setShowEventPrompt(true);
    } catch {
      setError('Couldn’t save profile. Try again.');
    } finally {
      setSaving(false);
    }
  }

  function hint() {
    if (!form.displayName.trim() && !form.school)
      return 'Add your name and school to continue.';
    if (!form.displayName.trim()) return 'Add your name to continue.';
    if (!form.school) return 'Choose your school to continue.';
    return '';
  }

  return (
    <section className="pf-page" aria-labelledby="profile-title">
      <header className="pf-header">
        <p className="pf-eyebrow">Make it yours</p>
        <h1 id="profile-title">Your profile</h1>
        <p className="pf-subtitle">
          A little context makes saying hello feel easier.
        </p>
      </header>

      {loading && (
        <p className="pf-status" role="status">
          Loading your profile…
        </p>
      )}
      {error && (
        <p className="pf-error" role="alert">
          {error}
        </p>
      )}

      {uid && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
        >
          <fieldset className="pf-fields" disabled={busy}>
            <div className="pf-photo">
              <button
                className="pf-avatar"
                type="button"
                aria-label={form.photo ? 'Change profile photo' : 'Add a photo'}
                onClick={() => photoInput.current.click()}
              >
                {form.photo ? <img src={form.photo} alt="" /> : <PersonIcon />}
                <span className="pf-pencil" aria-hidden="true">
                  <PencilIcon />
                </span>
              </button>
              <div className="pf-photo-text">
                <strong>{form.photo ? 'Your photo' : 'Add a photo'}</strong>
                <span>Optional, but helps people find you.</span>
                <span className="pf-photo-actions">
                  <button
                    type="button"
                    className="pf-link"
                    onClick={() => photoInput.current.click()}
                  >
                    {form.photo ? 'Change photo' : 'Choose photo'}
                  </button>
                  {form.photo && (
                    <button
                      type="button"
                      className="pf-link pf-link-muted"
                      onClick={() => update('photo', emptyProfile.photo)}
                    >
                      Remove
                    </button>
                  )}
                </span>
              </div>
              <input
                ref={photoInput}
                type="file"
                accept="image/*"
                hidden
                onChange={selectPhoto}
              />
            </div>

            <label className="pf-field">
              <span className="pf-label">
                Name <span className="pf-tag">Required</span>
              </span>
              <input
                required
                maxLength={60}
                autoComplete="nickname"
                placeholder="What should people call you?"
                value={form.displayName}
                onChange={(event) => update('displayName', event.target.value)}
              />
            </label>

            <label className="pf-field">
              <span className="pf-label">
                About you <span className="pf-tag">Optional</span>
              </span>
              <span className="pf-textarea">
                <textarea
                  rows={3}
                  maxLength={BIO_LIMIT}
                  placeholder="A short intro, favorite campus spot…"
                  value={form.bio}
                  onChange={(event) => update('bio', event.target.value)}
                />
                <span className="pf-counter" aria-hidden="true">
                  {form.bio.length}/{BIO_LIMIT}
                </span>
              </span>
            </label>

            <label className="pf-field">
              <span className="pf-label">
                School <span className="pf-tag">Required</span>
              </span>
              <span className="pf-select">
                <select
                  required
                  value={form.school}
                  onChange={(event) => update('school', event.target.value)}
                >
                  <option value="">Select your school</option>
                  {schools.map((school) => (
                    <option key={school} value={school}>
                      {school}
                    </option>
                  ))}
                </select>
                <ChevronDown />
              </span>
            </label>

            <fieldset className="pf-section">
              <legend className="pf-visually-hidden">Degree</legend>
              <div className="pf-section-head">
                <div>
                  <h2 aria-hidden="true">Degree</h2>
                  <p>Choose one</p>
                </div>
                {visibilitySwitch('degree', 'Degree')}
              </div>
              <div className="pf-chips">
                {degrees.map((degree) => (
                  <button
                    type="button"
                    key={degree}
                    className="pf-chip"
                    aria-pressed={form.degree === degree}
                    onClick={() =>
                      update('degree', form.degree === degree ? '' : degree)
                    }
                  >
                    {degree}
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className="pf-section">
              <legend className="pf-visually-hidden">Student status</legend>
              <div className="pf-section-head">
                <div>
                  <h2 aria-hidden="true">Student status</h2>
                  <p>Select any that apply</p>
                </div>
                {visibilitySwitch('statuses', 'Status')}
              </div>
              <div className="pf-checks">
                {statuses.map((status) => (
                  <label className="pf-check" key={status}>
                    <input
                      type="checkbox"
                      checked={form.statuses.includes(status)}
                      onChange={() => toggleChoice('statuses', status)}
                    />
                    <span className="pf-box" aria-hidden="true" />
                    {status}
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset className="pf-section">
              <legend className="pf-visually-hidden">Activity interests</legend>
              <div className="pf-section-head">
                <div>
                  <h2 aria-hidden="true">Activity interests</h2>
                  <p>Pick as many as you like</p>
                </div>
                {visibilitySwitch('interests', 'Activity interests')}
              </div>
              <div className="pf-chips">
                {interests.map((interest) => (
                  <button
                    type="button"
                    key={interest}
                    className="pf-chip"
                    aria-pressed={form.interests.includes(interest)}
                    onClick={() => toggleChoice('interests', interest)}
                  >
                    {interest}
                  </button>
                ))}
              </div>
            </fieldset>

            <button
              type="submit"
              className="pf-save"
              disabled={!valid || busy}
              aria-describedby="pf-save-hint"
            >
              {saving ? 'Saving…' : 'Save profile'}
              {!saving && <span aria-hidden="true">⟶</span>}
            </button>
            <p id="pf-save-hint" className="pf-hint">
              {hint()}
            </p>
          </fieldset>
          <p className="pf-status" role="status">
            {processingPhoto ? 'Preparing photo…' : message}
          </p>
        </form>
      )}

      {blocker.state === 'blocked' && (
        <Modal title="Leave Profile?" onCancel={() => blocker.reset()}>
          <p>You have changes on this page.</p>
          {error && <p role="alert">{error}</p>}
          <div className="profile-dialog-actions pf-dialog-actions">
            <button
              className="pf-dialog-primary"
              disabled={!valid || busy}
              onClick={() => save(true)}
            >
              {saving ? 'Saving…' : 'Save'}
            </button>
            <button disabled={busy} onClick={() => blocker.proceed()}>
              Discard
            </button>
            <button disabled={saving} onClick={() => blocker.reset()}>
              Keep editing
            </button>
          </div>
        </Modal>
      )}

      {showEventPrompt && blocker.state !== 'blocked' && (
        <WelcomeDialog
          name={saved.displayName.trim().split(/\s+/)[0]}
          close={() => setShowEventPrompt(false)}
          createInvitation={() => navigate('/create')}
          goHome={() => navigate('/')}
        />
      )}
    </section>
  );
}
