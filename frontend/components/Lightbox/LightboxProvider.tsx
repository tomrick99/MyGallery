"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import Lightbox from "./Lightbox";
import type { LightboxPhoto } from "./types";

type OpenLightbox = (id: string, trigger: HTMLButtonElement) => void;

const LightboxContext = createContext<OpenLightbox>(() => {});

export function useLightbox() {
  return useContext(LightboxContext);
}

// The featured pool and full archive navigate separately. The stream's
// repeated track uses the same IDs, so each photograph appears only once.
export default function LightboxProvider({
  photos,
  children,
}: {
  photos: LightboxPhoto[];
  children: ReactNode;
}) {
  const [viewer, setViewer] = useState<{
    index: number;
    trigger: HTMLButtonElement;
  } | null>(null);

  const open = useCallback<OpenLightbox>((id, trigger) => {
    const index = photos.findIndex((photo) => photo.id === id);
    if (index >= 0) setViewer({ index, trigger });
  }, [photos]);

  return (
    <LightboxContext.Provider value={open}>
      {children}
      {viewer && (
        <Lightbox
          photos={photos}
          initialIndex={viewer.index}
          trigger={viewer.trigger}
          onClose={() => setViewer(null)}
        />
      )}
    </LightboxContext.Provider>
  );
}
