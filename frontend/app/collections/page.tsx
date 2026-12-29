import { connection } from "next/server";
import Image from "next/image";
import Link from "next/link";
import { getCollections } from "@/lib/api/collections";
import styles from "./Collections.module.css";

export default async function CollectionsPage() {
  await connection();
  const collections = await getCollections();
  return (
    <>
      <h1 className={styles.title}>Collections</h1>
      {collections.length === 0 && <p className={styles.note}>No collections on view.</p>}
      {collections.map(({ slug, cover, name, description, photoCount }, index) => (
        <Link key={slug} className={styles.entry} href={"/collections/" + slug}>
          <div>
            <span className={styles.label}>{String(index + 1).padStart(2, "0")} / {photoCount} {photoCount === 1 ? "frame" : "frames"}</span>
            <h2>{name} <span aria-hidden>↗</span></h2>
            {description && <p className={styles.note}>{description}</p>}
          </div>
          {cover && (
            <Image unoptimized src={cover.image.cardUrl} alt="" width={1280}
              height={Math.round(1280 / cover.aspectRatio)} />
          )}
        </Link>
      ))}
    </>
  );
}
