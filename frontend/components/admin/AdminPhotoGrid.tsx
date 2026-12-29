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
  selected,
  onToggle,
}: {
  photos: AdminPhoto[];
  selected: string[];
  onToggle: (id: string) => void;
  onEdit: (photo: AdminPhoto) => void;
}) {
  return (
    <div className={styles.grid} role="list">
      {photos.map((photo) => (
        <div role="listitem" key={photo.id}>
          <label className={styles.selectPhoto}>
            <input type="checkbox" checked={selected.includes(photo.id)}
              disabled={selected.length >= 100 && !selected.includes(photo.id)}
              onChange={() => onToggle(photo.id)} aria-label={`Select ${photoCaptionText(photo)}`} />
            Select
          </label>
          <button
            type="button"
            className={styles.card}
            onClick={() => onEdit(photo)}
            aria-label={`Edit ${photoCaptionText(photo)}`}
          >
            <span className={styles.cardFrame}>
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
