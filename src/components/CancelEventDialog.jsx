import { useEffect, useRef, useState } from "react";
import { doc, writeBatch } from "firebase/firestore";
import { db } from "../firebase.js";

export default function CancelEventDialog({ eventId, title, onKeep, onCanceled }) {
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  async function confirm() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const event = doc(db, "events", eventId);
      const batch = writeBatch(db);
      batch.delete(doc(event, "host", "settings"));
      batch.delete(event);
      await batch.commit();
    } catch (err) {
      setError("Couldn’t cancel this event. " + (err.code || err.message));
      setBusy(false);
      return;
    }
    onCanceled();
  }

  return (
    <dialog ref={ref} className="app-dialog home-dialog" aria-labelledby="cancel-event-title"
      onCancel={e => { e.preventDefault(); if (!busy) onKeep(); }}>
      <h2 id="cancel-event-title">Cancel {title ? "“" + title + "”" : "this event"}?</h2>
      <p>This removes the event from Home and from everyone’s calendar.</p>
      {error && <p role="alert">{error}</p>}
      <button type="button" autoFocus disabled={busy} onClick={onKeep}>Keep event</button>
      <button type="button" disabled={busy} onClick={confirm}>{busy ? "Canceling…" : "Cancel event"}</button>
    </dialog>
  );
}
