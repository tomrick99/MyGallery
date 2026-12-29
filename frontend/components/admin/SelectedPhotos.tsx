"use client";

import { useState, type FormEvent } from "react";
import type { AdminCollection, Visibility } from "@/types/admin";
import { batchEdit, changeMembers } from "@/lib/api/admin-client";
import AdminModal from "./AdminModal";
import { Field } from "./fields";
import { describeAdminError } from "./errors";
import styles from "./admin.module.css";

export default function SelectedPhotos({ ids, collections, onClose, onSaved }: {
  ids: string[];
  collections: AdminCollection[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
      onSaved();
    } catch (e) {
      setError(describeAdminError(e));
    } finally {
      setBusy(false);
    }
  }

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const field = (name: string) => String(data.get(name)).trim() || undefined;
    const changes = {
      location: field("location"), takenAt: field("takenAt"),
      camera: field("camera"), lens: field("lens"),
      visibility: field("visibility") as Visibility | undefined,
      featured: field("featured") ? field("featured") === "true" : undefined,
    };
    const preview = Object.entries(changes).filter(([, value]) => value !== undefined)
      .map(([key, value]) => key + " → " + value);
    if (!preview.length) return setError("Choose at least one change.");
    if (window.confirm("Apply to " + ids.length + " selected photographs?\n" + preview.join("\n"))) {
      void run(() => batchEdit(ids, changes));
    }
  }

  return (
    <AdminModal label="Selected photographs" onClose={onClose} busy={busy} wide>
      <h2 className={styles.dialogTitle}>{ids.length} selected</h2>
      {editing ? (
        <form onSubmit={apply}>
          <fieldset className={styles.musicForm} disabled={busy}>
            <legend>Only filled fields will change.</legend>
            {(["Location", "Camera", "Lens"] as const).map(name => (
              <Field key={name} label={name}>
                <input className={styles.input} name={name.toLowerCase()} maxLength={name === "Camera" ? 150 : 200} />
              </Field>
            ))}
            <Field label="Taken at"><input className={styles.input} name="takenAt" type="date" /></Field>
            <Field label="Visibility">
              <select className={styles.input} name="visibility">
                <option value="">Keep current</option><option>PRIVATE</option><option>PUBLIC</option>
              </select>
            </Field>
            <Field label="Featured">
              <select className={styles.input} name="featured">
                <option value="">Keep current</option><option value="true">Yes</option><option value="false">No</option>
              </select>
            </Field>
            <button className={styles.primaryButton}>Review changes</button>
          </fieldset>
        </form>
      ) : (
        <>
          <p className={styles.dialogText}>Collection membership never changes visibility. Only add black-and-white photographs to Monochrome.</p>
          {collections.map(c => {
            const included = ids.filter(id => c.photoIds.includes(id)).length;
            return (
              <div key={c.id} className={styles.musicRow}>
                <div>{c.name} · {included} of {ids.length} included</div>
                <button className={styles.ghostButton} disabled={busy || included === ids.length}
                  onClick={() => void run(() => changeMembers(c.id, ids, true))}>Add to {c.name}</button>
                <button className={styles.ghostButton} disabled={busy || !included} onClick={() => {
                  if (window.confirm("Remove " + included + " from “" + c.name + "”? All originals will be kept.")) {
                    void run(() => changeMembers(c.id, ids, false));
                  }
                }}>Remove from {c.name}</button>
              </div>
            );
          })}
        </>
      )}
      {error && <p className={styles.errorBanner} role="alert">{error}</p>}
      <div className={styles.editorActions}>
        <button className={styles.ghostButton} disabled={busy} onClick={() => { setError(""); setEditing(!editing); }}>
          {editing ? "Collections" : "Edit metadata"}
        </button>
        <button className={styles.ghostButton} disabled={busy} onClick={onClose}>Close</button>
      </div>
    </AdminModal>
  );
}
