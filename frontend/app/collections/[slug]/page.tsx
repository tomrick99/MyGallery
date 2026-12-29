import Link from "next/link";
import { notFound } from "next/navigation";
import PhotoCard from "@/components/Archive/PhotoCard";
import LightboxProvider from "@/components/Lightbox/LightboxProvider";
import { getCollection } from "@/lib/api/collections";
import { assignArchiveVariants } from "@/lib/photos/layoutVariant";
import styles from "../Collections.module.css";

export default async function ExhibitionPage({ params }: { params: Promise<{ slug: string }> }) {
  const collection = await getCollection((await params).slug);
  if (!collection) notFound();
  const { name, description, photos } = collection;
  const variants = assignArchiveVariants(photos);

  return (
    <>
      <header className={styles.intro}>
        <Link href="/collections" className={styles.label}>← Collections</Link>
        <h1 className={styles.title}>{name}</h1>
        {description && <p className={styles.note}>{description}</p>}
      </header>
      {photos.length === 0 ? (
        <p className={styles.label}>No photographs on view yet</p>
      ) : (
        <LightboxProvider photos={photos}>
          <div className={styles.gallery}>
            {photos.map((photo, index) => (
              <PhotoCard key={photo.id} photo={photo} variant={variants[index]} />
            ))}
          </div>
        </LightboxProvider>
      )}
    </>
  );
}
