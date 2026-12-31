"use client";

import Image from "next/image";
import type { AdminPhoto } from "@/types/admin";
import { photoAltText, photoCaptionText } from "@/lib/photos/display";
import styles from "./admin.module.css";

/**
 * AdminPhotoGrid — photography-first cards with restrained status labels.
 * Uses backend derivative URLs as provided (thumbnail, unoptimized).
 */
export default function AdminPhotoGrid({
  photos,
  onEdit,
  selecting, selected,
  onToggle,
}: {
  photos: AdminPhoto[];
  selecting: boolean;
  selected: string[];
  onToggle: (id: string) => void;
  onEdit: (photo: AdminPhoto) => void;
}) {
  return (
    <div className={styles.grid} role="list">
      {photos.map((photo) => (
        <div role="listitem" key={photo.id}>
          <button
            type="button"
            className={styles.card}
            onClick={() => selecting ? onToggle(photo.id) : onEdit(photo)}
            disabled={selecting && selected.length >= 100 && !selected.includes(photo.id)}
            aria-pressed={selecting ? selected.includes(photo.id) : undefined}
            aria-label={`${selecting ? "Select" : "Edit"} ${photoCaptionText(photo)}`}
          >
            <span className={styles.cardFrame}>
              {selecting && <span className={styles.checkmark} aria-hidden="true" />}
              <Image
                src={photo.image.thumbnailUrl}
                alt={photoAltText(photo)}
                width={480}
                height={Math.round(480 / photo.aspectRatio)}
                unoptimized
                className={styles.cardImage}
              />
            </span>
            <span className={styles.cardMeta}>
              <span className={styles.cardTitle}>{photoCaptionText(photo)}</span>
              <span className={styles.cardDate}>{photo.takenAt}</span>
              <span className={styles.cardStatusRow}>
                <span
                  className={
                    photo.visibility === "PUBLIC"
                      ? styles.statusPublic
                      : styles.statusPrivate
                  }
                >
                  {photo.visibility}
                </span>
                {photo.featured ? (
                  <span className={styles.statusFeatured}>FEATURED</span>
                ) : null}
              </span>
            </span>
          </button>
        </div>
      ))}
    </div>
  );
}
