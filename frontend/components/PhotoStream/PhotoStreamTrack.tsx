import PhotoLightboxTrigger from "@/components/Lightbox/PhotoLightboxTrigger";
import Image from "next/image";
import type { PhotoSummary } from "@/types/photo";
import { photoAltText, photoCaptionText } from "@/lib/photos/display";
import styles from "./PhotoStream.module.css";

/**
 * PhotoStreamTrack — Server Component.
 *
 * Renders the photo figures. The list is duplicated once (A B C D A B C D)
 * so the client shell can loop seamlessly; the duplicate copy is
 * aria-hidden with empty alts. Each frame reserves its original proportions
 * before the image loads, independently of the caption below it.
 */

export default function PhotoStreamTrack({
  photos,
}: {
  photos: PhotoSummary[];
}) {
  const items = [...photos, ...photos];

  return (
    <>
      {items.map((photo, i) => {
        const duplicate = i >= photos.length;
        const alt = photoAltText(photo);
        const caption = photoCaptionText(photo);

        return (
          <figure
            key={`${photo.id}-${i}`}
            className={styles.item}
            style={{ width: `calc(var(--frame-height) * ${photo.aspectRatio})` }}
            aria-hidden={duplicate || undefined}
            data-loop-start={i === photos.length ? "" : undefined}
          >
            <div className={styles.frame}>
              <Image
                src={photo.image.cardUrl}
                alt={duplicate ? "" : alt}
                fill
                unoptimized
                loading={i < 3 ? "eager" : "lazy"}
                className={styles.image}
              />
              <PhotoLightboxTrigger photo={photo} duplicate={duplicate} />
            </div>
            <figcaption className={styles.caption}>
              {caption === String(photo.year) ? caption : `${caption} · ${photo.year}`}
            </figcaption>
          </figure>
        );
      })}
    </>
  );
}
