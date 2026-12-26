import type { ArchiveYear as ArchiveYearData } from "@/types/archive";
import LightboxProvider from "@/components/Lightbox/LightboxProvider";
import ArchiveYear from "./ArchiveYear";
import styles from "./Archive.module.css";

/**
 * ArchiveSection — Server Component.
 *
 * The Timeline Archive. Consumes the backend `GET /api/v1/archive` response
 * directly — already grouped Year → Month → Photos and ordered newest
 * first; no client-side regrouping or re-sorting. An empty archive is a
 * valid state and renders nothing.
 */
export default function ArchiveSection({
  years,
}: {
  years: ArchiveYearData[];
}) {
  if (years.length === 0) return null;

  const photos = years.flatMap((year) =>
    year.months.flatMap((month) => month.photos),
  );

  return (
    <section
      id="archive"
      className={styles.archive}
      aria-label="Photography archive by time"
    >
      <div className={styles.header}>
        <span>ARCHIVE BY TIME</span>
      </div>
      <LightboxProvider photos={photos}>
        {years.map((year) => (
          <ArchiveYear key={year.year} year={year} />
        ))}
      </LightboxProvider>
    </section>
  );
}
