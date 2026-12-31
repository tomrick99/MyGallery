import type { ReactNode } from "react";
import Navigation from "@/components/Navigation/Navigation";
import styles from "./Collections.module.css";

export const metadata = { title: "Collections — Frames by Tom" };

export default function CollectionsLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Navigation collections />
      <main className={styles.page}>{children}</main>
    </>
  );
}
