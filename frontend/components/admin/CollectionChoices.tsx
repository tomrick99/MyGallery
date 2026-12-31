import type { AdminCollection } from "@/types/admin";
import styles from "./admin.module.css";

export default function CollectionChoices({ collections, selected, onChange, disabled }: {
  collections: AdminCollection[];
  selected: string[];
  onChange: (ids: string[]) => void;
  disabled: boolean;
}) {
  if (!collections.length) return null;
  return (
    <fieldset className={styles.memberships} disabled={disabled}>
      <legend className={styles.fieldLabel}>Collections</legend>
      {collections.map(c => (
        <label key={c.id} className={styles.checkboxField}>
          <input type="checkbox" checked={selected.includes(c.id)} onChange={e =>
            onChange(e.target.checked ? [...selected, c.id] : selected.filter(id => id !== c.id))} />
          {c.name}{!c.published && " (draft)"}
        </label>
      ))}
    </fieldset>
  );
}
