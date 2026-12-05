import { useState } from 'react';

export default function AttendanceConfirmation({ storageKey }) {
  const [attendance, setAttendance] = useState(() => {
    try {
      return localStorage.getItem(storageKey);
    } catch {
      return null;
    }
  });
  const [error, setError] = useState('');

  function confirm(value) {
    try {
      localStorage.setItem(storageKey, value);
      setAttendance(value);
      setError('');
    } catch {
      setError('Couldn’t save attendance. Check browser storage and try again.');
    }
  }

  return (
    <section className="invitation-participants" aria-labelledby="attendance-title">
      <div className="invitation-participant-heading">
        <h2 id="attendance-title">Did you attend?</h2>
      </div>
      <div className="invitation-actions invitation-attendance">
        <button type="button" aria-pressed={attendance === 'yes'} onClick={() => confirm('yes')}>
          I attended
        </button>
        <button type="button" aria-pressed={attendance === 'no'} onClick={() => confirm('no')}>
          I couldn’t attend
        </button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {attendance && <p role="status">Attendance saved on this browser.</p>}
    </section>
  );
}
