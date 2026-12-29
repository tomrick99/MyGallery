"use client";

import Image from "next/image";
import { useState, useEffect, type FormEvent } from "react";
import type { AdminCollection, AdminPhotoPage } from "@/types/admin";
import { deleteCollection, listPhotos, saveCollection } from "@/lib/api/admin-client";
import { photoCaptionText } from "@/lib/photos/display";
import { describeAdminError } from "./errors";
import AdminModal from "./AdminModal";
import { Field } from "./fields";
import styles from "./admin.module.css";

function CoverPicker({ collection, value, onChange }: {
  collection: AdminCollection;
  value: string | null;
  onChange: (id: string | null) => void;
}) {
  const [page, setPage] = useState(0);
  const [data, setData] = useState<AdminPhotoPage | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    listPhotos(page, { collectionId: collection.id, visibility: "PUBLIC" })
      .then(result => { if (active) setData(result); })
      .catch(err => { if (active) setError(describeAdminError(err)); });
    return () => { active = false; };
  }, [page, collection.id]);

  return (
    <fieldset className={styles.covers}>
      <legend>Cover · public photographs</legend>
      <label className={styles.checkboxField}>
        <input type="radio" name="cover" checked={!value} onChange={() => onChange(null)} />
        Latest public photograph
      </label>
      {error && <p role="alert">{error}</p>}
      <div className={styles.dashboardActions}>
        {data?.items.map(photo => (
          <label key={photo.id} className={styles.cover}>
            <Image unoptimized src={photo.image.thumbnailUrl} alt={photoCaptionText(photo)} width={92} height={76} />
            <input type="radio" name="cover" checked={value === photo.id} onChange={() => onChange(photo.id)} />
          </label>
        ))}
      </div>
      {data && data.totalPages > 1 && (
        <div className={styles.dashboardActions}>
          <button type="button" disabled={!page} onClick={() => setPage(page - 1)}>Previous covers</button>
          <button type="button" disabled={page + 1 >= data.totalPages} onClick={() => setPage(page + 1)}>More covers</button>
        </div>
      )}
    </fieldset>
  );
}

export default function CollectionManager({ collections, onClose, onSaved }: {
  collections: AdminCollection[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [editing, setEditing] = useState<AdminCollection | null | undefined>();
  const [cover, setCover] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function choose(entry?: AdminCollection | null) {
    setEditing(entry);
    setCover(entry?.coverPhotoId ?? null);
    setError("");
  }

  async function run(action: () => Promise<unknown>) {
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

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void run(() => saveCollection(editing?.id ?? null, {
      name: String(form.get("name")).trim(),
      slug: String(form.get("slug")),
      description: String(form.get("description")).trim() || null,
      sortOrder: Number(form.get("order")),
      published: form.has("published"),
      coverPhotoId: cover,
    }));
  }

  return (
    <AdminModal label="Collections" onClose={onClose} busy={busy} wide>
      <h2 className={styles.dialogTitle}>Collections</h2>
      {editing === undefined ? (
        <>
          <p className={styles.dialogText}>Select photographs in the archive to add or remove them.</p>
          {collections.map(c => (
            <div key={c.id} className={styles.musicRow}>
              <div>{c.sortOrder} · {c.name} · {c.photoIds.length} frames · {c.published ? "Published" : "Draft"}</div>
              <button className={styles.ghostButton} onClick={() => choose(c)}>Edit {c.name}</button>
            </div>
          ))}
          <div className={styles.editorActions}>
            <button className={styles.primaryButton} onClick={() => choose(null)}>New collection</button>
            <button className={styles.ghostButton} onClick={onClose}>Close</button>
          </div>
        </>
      ) : (
        <form onSubmit={submit}>
          <fieldset disabled={busy} className={styles.musicForm}>
            <Field label="Name"><input className={styles.input} name="name" required maxLength={120} defaultValue={editing?.name} /></Field>
            <Field label="Slug · lowercase letters, numbers and hyphens">
              <input className={styles.input} name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={100} defaultValue={editing?.slug} />
            </Field>
            <Field label="Description">
              <textarea className={styles.textarea} name="description" maxLength={2000} defaultValue={editing?.description ?? ""} />
            </Field>
            <Field label="Sort order · lowest first">
              <input className={styles.input} type="number" name="order" min={0} max={999999} required defaultValue={editing?.sortOrder ?? collections.length} />
            </Field>
            <label className={styles.checkboxField}>
              <input type="checkbox" name="published" defaultChecked={editing?.published} /> Published
            </label>
            {editing && <CoverPicker collection={editing} value={cover} onChange={setCover} />}
            {error && <p role="alert" className={styles.errorBanner}>{error}</p>}
            <div className={styles.editorActions}>
              <button className={styles.primaryButton}>Save collection</button>
              <button type="button" className={styles.ghostButton} onClick={() => choose()}>Cancel</button>
              {editing && (
                <button type="button" className={styles.dangerButton} onClick={() => {
                  if (window.confirm("Delete “" + editing.name + "” and its memberships? All photographs and originals will be kept.")) {
                    void run(() => deleteCollection(editing.id));
                  }
                }}>Delete collection</button>
              )}
            </div>
          </fieldset>
        </form>
      )}
    </AdminModal>
  );
}
