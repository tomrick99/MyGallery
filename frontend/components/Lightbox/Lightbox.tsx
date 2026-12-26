"use client";

import Image from "next/image";
import { useLayoutEffect, useRef, useState } from "react";
import { photoAltText, photoCaptionText } from "@/lib/photos/display";
import type { LightboxPhoto } from "./types";
import styles from "./Lightbox.module.css";

const INTRINSIC_WIDTH = 2048;
const SWIPE_DISTANCE = 44;

export default function Lightbox({
  photos,
  initialIndex,
  trigger,
  onClose,
}: {
  photos: LightboxPhoto[];
  initialIndex: number;
  trigger: HTMLButtonElement;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const [index, setIndex] = useState(initialIndex);
  const photo = photos[index];
  const dialogLabel = photoCaptionText(photo);

  function navigate(step: number) {
    setIndex((current) => (current + step + photos.length) % photos.length);
  }

  useLayoutEffect(() => {
    const dialog = dialogRef.current!;
    const root = document.documentElement;
    const previousOverflow = document.body.style.overflow;
    const previousGutter = root.style.scrollbarGutter;
    if (window.innerWidth > root.clientWidth) root.style.scrollbarGutter = "stable";
    document.body.style.overflow = "hidden";
    dialog.showModal();
    dialog.focus({ preventScroll: true });

    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
      root.style.scrollbarGutter = previousGutter;
      trigger.focus({ preventScroll: true });
    };
  }, [trigger]);

  return (
    <dialog
      ref={dialogRef}
      aria-label={dialogLabel}
      className={styles.backdrop}
      onCancel={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          navigate(event.key === "ArrowLeft" ? -1 : 1);
        }
      }}
      onTouchStart={({ touches }) => {
        start.current = touches.length === 1
          ? { x: touches[0].clientX, y: touches[0].clientY }
          : null;
      }}
      onTouchCancel={() => { start.current = null; }}
      onTouchEnd={({ changedTouches }) => {
        const origin = start.current;
        start.current = null;
        if (!origin) return;
        const dx = changedTouches[0].clientX - origin.x;
        const dy = changedTouches[0].clientY - origin.y;
        if (Math.abs(dx) >= SWIPE_DISTANCE && Math.abs(dx) > Math.abs(dy)) {
          navigate(dx < 0 ? 1 : -1);
        }
      }}
    >
      <button
        type="button"
        className={styles.close}
        onClick={onClose}
        aria-label="Close photograph viewer"
      >
        CLOSE
      </button>
      <figure className={styles.figure}>
        <Image
          src={photo.image.displayUrl}
          alt={photoAltText(photo)}
          width={INTRINSIC_WIDTH}
          height={Math.round(INTRINSIC_WIDTH / photo.aspectRatio)}
          className={styles.image}
          priority
          unoptimized
        />
        <figcaption className={styles.caption} aria-live="polite">
          <span>{dialogLabel}</span>
          <span>{photo.takenAt}</span>
        </figcaption>
      </figure>
    </dialog>
  );
}
