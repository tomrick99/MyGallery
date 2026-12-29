"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { Visibility, AdminCollection, UploadInfo } from "@/types/admin";
import {
  AdminApiError,
  createPhoto,
  requestUploadSignature,
  uploadToCloudinary,
} from "@/lib/api/admin-client";
import { duplicate, fingerprint } from "@/lib/admin/duplicates";
import { captureFields, readCapture } from "@/lib/admin/exif";
import { describeAdminError } from "./errors";
import {
  createQueueItem,
  isSignatureExpiring,
  resolveMimeType,
  type QueueItem,
} from "./uploadQueue";
import AdminModal from "./AdminModal";
import styles from "./admin.module.css";

/**
 * AdminUploadPanel — batch direct-upload queue.
 *
 * Per item: signed request → browser → Cloudinary → Spring verified create.
 * At most 2 items upload concurrently. Replay-safe per item: if Cloudinary
 * succeeded but create failed, retry performs ONLY createPhoto — never a
 * second asset. Defaults for NEW uploads: featured=true, visibility=PUBLIC.
 */

const CONCURRENCY = 2;

export default function AdminUploadPanel({
  collections, inventory, onClose, onSaved,
}: {
  collections: AdminCollection[];
  inventory: UploadInfo[];
  onClose: () => void;
  /** Called after each batch run that produced creations — refresh list. */
  onSaved: () => void;
}) {
  const [items, setItems] = useState<QueueItem[]>([]);
  const [featured, setFeatured] = useState(true);
  const [visibility, setVisibility] = useState<Visibility>("PUBLIC");

  const [collectionIds, setCollectionIds] = useState<string[]>([]);
  const scanning = useRef(Promise.resolve());
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  const patch = useCallback((id: string, changes: Partial<QueueItem>) => {
    setItems((current) =>
      current.map((item) => (item.id === id ? { ...item, ...changes } : item)),
    );
  }, []);

  // Revoke every remaining preview URL on unmount.
  useEffect(() => {
    const ref = itemsRef;
    return () => {
      for (const item of ref.current) {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  const addFiles = (files: File[]) => {
    const created = files.map(createQueueItem);
    setItems(current => [...current, ...created.map(item => ({ ...item, checking: !!item.previewUrl }))]);
    for (const item of created) {
      if (!item.previewUrl) continue;
      // Bound memory use when several large originals are selected together.
      scanning.current = scanning.current.then(async () => {
        const [capture, hashes] = await Promise.all([readCapture(item.file), fingerprint(item.file)]);
        patch(item.id, { ...hashes, capture, takenAt: capture.takenAt ?? "", checking: false });
      });
    }
  };

  const warnings = useMemo(() => items.map((item, index) =>
    duplicate(item, inventory, items.slice(0, index))
  ), [items, inventory]);
  const checking = items.some(item => item.checking);

  const removeItem = (id: string) => {
    const item = itemsRef.current.find((entry) => entry.id === id);
    if (!window.confirm("Remove this file from the upload queue?")) return;
    if (item?.previewUrl) URL.revokeObjectURL(item.previewUrl);
    setItems((current) => current.filter((entry) => entry.id !== id));
  };

  const processItem = useCallback(
    async (id: string) => {
      const item = itemsRef.current.find((entry) => entry.id === id);
      if (!item?.previewUrl || item.checking || item.state === "done") return;
      if (!item.takenAt) {
        patch(id, { state: "error", error: "Taken At is required." });
        return;
      }

      try {
        let publicId = item.uploadedPublicId;

        if (!publicId) {
          const mime = resolveMimeType(item.file);
          if (!mime) {
            patch(id, { state: "error", error: "Unsupported file type." });
            return;
          }
          patch(id, { state: "preparing", error: null });
          const signatureRequest = {
            fileName: item.file.name,
            contentType: mime,
            bytes: item.file.size,
          };
          let signature = await requestUploadSignature(signatureRequest);
          if (isSignatureExpiring(signature)) {
            signature = await requestUploadSignature(signatureRequest);
          }

          patch(id, { state: "uploading", progress: 0 });
          await uploadToCloudinary(signature, item.file, (percent) =>
            patch(id, { progress: percent }),
          );
          publicId = signature.publicId;
          patch(id, { uploadedPublicId: publicId });
        }

        patch(id, { state: "verifying" });
        await createPhoto({
          title: item.title.trim() === "" ? null : item.title.trim(),
          takenAt: item.takenAt,
          location: null,
          featured,
          visibility,
          collectionIds,
          fileHash: item.fileHash ?? null,
          visualHash: item.visualHash ?? null,
          camera: item.capture?.camera?.trim() || null,
          lens: item.capture?.lens?.trim() || null,
          focalLengthMm: Number(item.capture?.focalLengthMm) || null,
          aperture: Number(item.capture?.aperture) || null,
          shutterSpeedSeconds: Number(item.capture?.shutterSpeedSeconds) || null,
          iso: Number(item.capture?.iso) || null,
          description: null,
          cloudinaryPublicId: publicId,
        });
        patch(id, { state: "done", progress: 100, error: null });
      } catch (err) {
        patch(id, {
          state: "error",
          error:
            err instanceof AdminApiError
              ? describeAdminError(err)
              : "Upload failed.",
        });
      }
    },
    [featured, visibility, collectionIds, patch],
  );

  const busy = items.some(
    (item) =>
      item.state === "preparing" ||
      item.state === "uploading" ||
      item.state === "verifying",
  );

  const pending = items.filter(
    (item) => item.state === "ready" || (item.state === "error" && !!item.previewUrl),
  );
  const doneCount = items.filter((item) => item.state === "done").length;
  const errorCount = items.filter((item) => item.state === "error").length;
  const missingDates = pending.filter((item) => !item.takenAt).length;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || pending.length === 0) return;

    if (checking) return;
    const matches = items.filter((item, index) => warnings[index] && !item.uploadedPublicId && pending.includes(item));
    if (matches.length && !window.confirm("Upload flagged files too?\n" + matches.map(item =>
      warnings[items.indexOf(item)] + " · " + item.file.name).join("\n"))) return;
    const queue = pending.map((item) => item.id);
    const workers = Array.from({ length: CONCURRENCY }, async () => {
      let next = queue.shift();
      while (next) {
        await processItem(next);
        next = queue.shift();
      }
    });
    await Promise.all(workers);

    onSaved();
  };

  return (
    <AdminModal label="Upload photos" busy={busy} onClose={onClose} wide>
      <form className={styles.uploadForm} onSubmit={submit}>
        <div className={styles.uploadCommon}>
          <Field fileInput onFiles={addFiles} disabled={busy} />
          <label className={styles.checkboxField}>
            <input
              type="checkbox"
              checked={featured}
              onChange={(e) => setFeatured(e.target.checked)}
              disabled={busy}
            />
            <span>Featured</span>
          </label>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Visibility</span>
            <select
              className={styles.input}
              value={visibility}
              disabled={busy}
              onChange={(e) => setVisibility(e.target.value as Visibility)}
            >
              <option value="PUBLIC">PUBLIC</option>
              <option value="PRIVATE">PRIVATE</option>
            </select>
          </label>
        </div>

        <p className={styles.uploadSummary}>
          Duplicate checks cover this queue and previously fingerprinted uploads. Review visual matches before uploading.
        </p>
        {collections.length > 0 && (
          <fieldset className={styles.memberships} disabled={busy}>
            <legend>Add this batch to collections · choose only black-and-white frames for Monochrome</legend>
            {collections.map(c => (
              <label key={c.id} className={styles.checkboxField}>
                <input type="checkbox" checked={collectionIds.includes(c.id)} onChange={e =>
                  setCollectionIds(e.target.checked ? [...collectionIds, c.id] : collectionIds.filter(id => id !== c.id))} />
                {c.name}
              </label>
            ))}
          </fieldset>
        )}
        {items.length > 0 ? (
          <ul className={styles.queue}>
            {items.map((item, index) => (
              <li key={item.id} className={styles.queueItem}>
                <span className={styles.queueThumb}>
                  {item.previewUrl && !item.previewFailed ? (
                    // Local object-URL preview; revoked on remove/unmount.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.previewUrl}
                      alt=""
                      onError={() => patch(item.id, { previewFailed: true })}
                    />
                  ) : (
                    <span className={styles.queueThumbEmpty}>—</span>
                  )}
                </span>

                <span className={styles.queueMain}>
                  <span className={styles.queueName}>{item.file.name}</span>
                  <span className={styles.queueInputs}>
                    <input
                      type="text"
                      className={styles.input}
                      placeholder="Title (optional)"
                      maxLength={200}
                      value={item.title}
                      disabled={busy || item.checking || item.state === "done"}
                      onChange={(e) => patch(item.id, { title: e.target.value })}
                      aria-label={`Title for ${item.file.name}`}
                    />
                    <input
                      type="date"
                      className={`${styles.input} ${!item.takenAt && item.state !== "done" ? styles.dateMissing : ""}`}
                      value={item.takenAt}
                      disabled={busy || item.checking || item.state === "done"}
                      onChange={(e) =>
                        patch(item.id, { takenAt: e.target.value })
                      }
                      aria-label={`Taken at for ${item.file.name}`}
                      required={item.state === "ready"}
                    />
                  </span>
                  {item.checking && <span>Checking file…</span>}
                  {item.capture && !item.fileHash && <span>Exact check unavailable. Use HTTPS or localhost.</span>}
                  {item.capture && !item.visualHash && <span>Visual comparison unavailable.</span>}
                  {warnings[index] && <span className={styles.queueError}>{warnings[index]} · archive or earlier selection</span>}
                  {item.capture && (
                    <details className={styles.exif}>
                      <summary>Review EXIF · {item.capture.camera || "Camera settings"}</summary>
                      <div className={styles.exifFields}>
                        {Object.entries(captureFields).map(([name, label]) => {
                          const key = name as keyof typeof captureFields;
                          const numeric = key !== "camera" && key !== "lens";
                          return (
                            <label key={key} className={styles.field}>{label}
                              <input className={styles.input} type={numeric ? "number" : "text"}
                                min={numeric ? 0.000000001 : undefined} step={key === "iso" ? 1 : "any"}
                                maxLength={key === "camera" ? 150 : 200}
                                disabled={busy || item.state === "done"} value={item.capture?.[key] ?? ""}
                                onChange={e => patch(item.id, { capture: { ...item.capture, [key]: e.target.value } })} />
                            </label>
                          );
                        })}
                      </div>
                    </details>
                  )}
                  {item.state === "uploading" || item.state === "verifying" || item.state === "preparing" ? (
                    <span className={styles.queueProgress}>
                      <span
                        className={styles.queueProgressBar}
                        style={{ width: `${item.state === "uploading" ? item.progress : 100}%` }}
                      />
                    </span>
                  ) : null}
                  {item.error ? (
                    <span className={styles.queueError}>{item.error}</span>
                  ) : null}
                </span>

                <span className={styles.queueSide}>
                  <span className={styles.queueState} data-state={item.state}>
                    {item.state === "done"
                      ? "Done"
                      : item.state === "uploading"
                        ? `${item.progress}%`
                        : item.state === "error"
                          ? "Needs attention"
                          : item.state === "ready"
                            ? "Ready"
                            : "…"}
                  </span>
                  {item.state === "error" && item.uploadedPublicId ? (
                    <button
                      type="button"
                      className={styles.ghostButton}
                      disabled={busy || checking || !item.previewUrl || !item.takenAt}
                      onClick={() => void processItem(item.id).then(onSaved)}
                    >
                      Retry Save
                    </button>
                  ) : item.state === "error" && item.previewUrl ? (
                    <button
                      type="button"
                      className={styles.ghostButton}
                      disabled={busy || checking || !item.previewUrl || !item.takenAt}
                      onClick={() => {
                        if (item.uploadedPublicId || !warnings[index] ||
                            window.confirm(warnings[index] + " · upload " + item.file.name + " anyway?")) {
                          void processItem(item.id).then(onSaved);
                        }
                      }}
                    >
                      Retry
                    </button>
                  ) : null}
                  {item.state !== "done" && !busy ? (
                    <button
                      type="button"
                      className={styles.queueRemove}
                      onClick={() => removeItem(item.id)}
                      aria-label={`Remove ${item.file.name}`}
                    >
                      Remove
                    </button>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.stateText}>
            Select one or more photographs to begin.
          </p>
        )}

        {items.length > 0 && (doneCount > 0 || errorCount > 0) ? (
          <p className={styles.uploadSummary} aria-live="polite">
            {doneCount} uploaded
            {errorCount > 0 ? ` · ${errorCount} needs attention` : ""}
          </p>
        ) : null}

        {missingDates > 0 ? (
          <p className={styles.queueError}>
            {missingDates} photo{missingDates === 1 ? "" : "s"} missing a
            capture date — fill the highlighted Taken At fields.
          </p>
        ) : null}

        <div className={styles.editorActions}>
          <button
            type="submit"
            className={styles.primaryButton}
            disabled={checking || busy || pending.length === 0}
          >
            Upload {pending.length} photo{pending.length === 1 ? "" : "s"}
          </button>
          <button
            type="button"
            className={styles.ghostButton}
            onClick={onClose}
            disabled={busy}
          >
            {doneCount > 0 ? "Done" : "Cancel"}
          </button>
        </div>
      </form>
    </AdminModal>
  );
}

function Field({
  onFiles,
  disabled,
}: {
  fileInput?: boolean;
  onFiles: (files: File[]) => void;
  disabled: boolean;
}) {
  return (
    <label className={styles.field}>
      <span className={styles.fieldLabel}>
        Files (JPEG / PNG / WebP / HEIC / HEIF, ≤ 50 MiB each)
      </span>
      <input
        type="file"
        multiple
        accept=".jpg,.jpeg,.png,.webp,.heic,.heif"
        className={styles.fileInput}
        disabled={disabled}
        onChange={(e) => {
          onFiles(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
    </label>
  );
}
