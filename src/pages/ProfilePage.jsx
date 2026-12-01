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

function VisibilitySwitch({ label, checked, onChange }) {
  return (
    <label className="visibility-switch">
      <input
        type="checkbox"
        role="switch"
        aria-label={`Make ${label.toLowerCase()} public`}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="visibility-state" aria-hidden="true">
        {checked ? 'Public' : 'Private'}
      </span>
      <span className="visibility-track" aria-hidden="true" />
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
      className="profile-dialog"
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

  return (
    <section className="profile-screen" aria-labelledby="profile-title">
      <h1 id="profile-title">Profile</h1>
      {loading && <p role="status">Loading your profile…</p>}
      {error && (
        <p className="error" role="alert">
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
          <fieldset className="profile-fields" disabled={busy}>
            <div className="profile-photo-row">
              <button
                className="profile-avatar"
                type="button"
                aria-label={form.photo ? 'Edit profile photo' : 'Add a photo'}
                onClick={() => photoInput.current.click()}
              >
                {form.photo ? (
                  <img src={form.photo} alt="" />
                ) : (
                  <span aria-hidden="true">+</span>
                )}
                <span className="profile-pencil" aria-hidden="true">
                  ✎
                </span>
              </button>

              <input
                ref={photoInput}
                type="file"
                accept="image/*"
                hidden
                onChange={selectPhoto}
              />
            </div>

            <label className="profile-field">
              Name (required)
              <input
                required
                maxLength={60}
                autoComplete="nickname"
                placeholder="Enter your name"
                value={form.displayName}
                onChange={(event) => update('displayName', event.target.value)}
              />
            </label>

            <label className="profile-field">
              About you
              <textarea
                rows={3}
                maxLength={240}
                placeholder="Tell people a little about yourself"
                value={form.bio}
                onChange={(event) => update('bio', event.target.value)}
              />
            </label>

            <label className="profile-field">
              School (required)
              <select
                required
                value={form.school}
                onChange={(event) => update('school', event.target.value)}
              >
                <option value="">Select a school</option>
                {schools.map((school) => (
                  <option key={school} value={school}>
                    {school}
                  </option>
                ))}
              </select>
            </label>

            <fieldset className="profile-section" aria-labelledby="profile-degree-heading">
              <div className="section-heading-row">
                <h2 className="form-group-title" id="profile-degree-heading">Degree</h2>
                {visibilitySwitch('degree', 'Degree')}
              </div>
              <div className="profile-choices">
                {degrees.map((degree) => (
                  <button
                    type="button"
                    key={degree}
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

            <fieldset className="profile-section" aria-labelledby="profile-status-heading">
              <div className="section-heading-row">
                <h2 className="form-group-title" id="profile-status-heading">Status</h2>
                {visibilitySwitch('statuses', 'Status')}
              </div>
              {statuses.map((status) => (
                <label className="profile-check" key={status}>
                  <input
                    type="checkbox"
                    checked={form.statuses.includes(status)}
                    onChange={() => toggleChoice('statuses', status)}
                  />
                  {status}
                </label>
              ))}
            </fieldset>

            <fieldset className="profile-section" aria-labelledby="profile-interests-heading">
              <div className="section-heading-row">
                <h2 className="form-group-title" id="profile-interests-heading">Activity interests</h2>
                {visibilitySwitch('interests', 'Activity interests')}
              </div>
              <div className="profile-choices">
                {interests.map((interest) => (
                  <button
                    type="button"
                    key={interest}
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
              className="save-button"
              disabled={!valid || busy}
            >
              {saving ? 'Saving…' : 'Save'}
            </button>
          </fieldset>
          <p role="status">{processingPhoto ? 'Preparing photo…' : message}</p>
        </form>
      )}

      {blocker.state === 'blocked' && (
        <Modal title="Leave Profile?" onCancel={() => blocker.reset()}>
          <p>You have changes on this page.</p>
          {error && <p role="alert">{error}</p>}
          <div className="profile-dialog-actions">
            <button disabled={!valid || busy} onClick={() => save(true)}>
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
        <Modal
          title="Profile saved."
          onCancel={() => setShowEventPrompt(false)}
        >
          <p>Ready to create your first event?</p>
          <div className="profile-dialog-actions">
            <button onClick={() => navigate('/create')}>Create event</button>
            <button onClick={() => setShowEventPrompt(false)}>
              Stay on Profile
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
