/** Match the existing public route and database limits, including the suffix. */
export function collectionSlug(name: string, taken: ReadonlySet<string>): string {
  const normalized = name.normalize("NFKD").toLowerCase().replace(/\p{M}/gu, "");
  const latin = normalized.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  // Derive a stable ASCII path even when the name has no Latin letters.
  const base = latin || "collection-" + Array.from(normalized || name, char =>
    char.codePointAt(0)!.toString(36)
  ).join("-");
  for (let number = 1; ; number++) {
    const suffix = number === 1 ? "" : "-" + number;
    const slug = base.slice(0, 100 - suffix.length).replace(/-$/, "") + suffix;
    if (!taken.has(slug)) return slug;
  }
}
