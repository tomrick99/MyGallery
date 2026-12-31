export interface Song {
  id: string;
  personalId: string;
  title: string;
  artist: string;
  url: string;
}

export async function dailySong(current: string | null, previous: string | null, older: string | null, signal: AbortSignal): Promise<Song | null> {
  const setting = process.env.NEXT_PUBLIC_ADMIN_API_BASE_URL;
  const origin = setting === "same-origin" ? window.location.origin : setting;
  if (!origin) return null;
  const endpoint = new URL("/api/v1/music/daily", origin);
  if (current) endpoint.searchParams.set("current", current);
  if (older) endpoint.searchParams.set("older", older);
  if (previous) endpoint.searchParams.set("previous", previous);
  const response = await fetch(endpoint, { signal, cache: "no-store", credentials: "omit" });
  if (!response.ok) throw new Error("Daily music unavailable");
  if (response.status === 204) return null;
  const song: Song = await response.json();
  return { ...song, url: new URL(song.url, origin).href };
}
