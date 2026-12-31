"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import styles from "./admin.module.css";

/**
 * Shared admin modal: dialog semantics, Escape-to-close (unless busy),
 * backdrop click to close, focus moved inside on open and returned on
 * unmount.
 */
export default function AdminModal({
  label,
  busy = false,
  onClose,
  children,
  wide = false,
}: {
  label: string;
  busy?: boolean;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  // Keep focus and scroll ownership stable while upload progress or busy state changes.
  useLayoutEffect(() => {
    const dialog = dialogRef.current!;
    const trigger = document.activeElement;
    const root = document.documentElement;
    const oldOverflow = root.style.overflow;
    const oldGutter = root.style.scrollbarGutter;
    if (window.innerWidth > root.clientWidth) root.style.scrollbarGutter = "stable";
    root.style.overflow = "hidden";
    dialog.showModal();
    dialog.focus({ preventScroll: true });
    return () => {
      dialog.close();
      root.style.overflow = oldOverflow;
      root.style.scrollbarGutter = oldGutter;
      if (trigger instanceof HTMLElement) trigger.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      role="dialog"
      aria-label={label}
      className={styles.modalBackdrop}
      onCancel={event => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      onClick={event => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <div className={`${styles.modal} ${wide ? styles.modalWide : ""}`}>
        {children}
      </div>
    </dialog>
  );
}
