import Link from "next/link";
import styles from "./Navigation.module.css";

export default function Navigation({ collections = false }: { collections?: boolean }) {
  return (
    <nav aria-label="Main" className={styles.nav}>
      <Link href="/">Frames by Tom</Link>
      <Link href="/#archive">Archive</Link>
      <Link href="/collections" aria-current={collections ? "location" : undefined}>
        Collections
      </Link>
    </nav>
  );
}
