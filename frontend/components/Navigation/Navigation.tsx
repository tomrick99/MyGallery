import Link from "next/link";
import styles from "./Navigation.module.css";

export default function Navigation({ collections = false }: { collections?: boolean }) {
  return (
    <nav aria-label="Main" className={styles.nav}>
      {collections && <Link href="/" className={styles.brand}>Frames by Tom</Link>}
      <Link href="/#archive">Archive</Link>
      <Link href="/collections" prefetch={false} aria-current={collections ? "location" : undefined}>
        Collections
      </Link>
    </nav>
  );
}
