"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { todayMusic, setTodayMusic, previewMusic, listMusic, editMusic, removeMusic, addMusic, type MusicTrack } from "@/lib/api/admin-client";
import AdminModal from "./AdminModal";
import styles from "./admin.module.css";

function Preview({ file, id }: { file: File | null; id?: string }) {
  const [playing, setPlaying] = useState(false);
  const media = useRef<HTMLAudioElement>(null);
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const audio = media.current;
    const abort = new AbortController();
    let objectUrl = "";
    async function load() {
      const src = file ? URL.createObjectURL(file) : await previewMusic(id!, abort.signal);
      if (src.startsWith("blob:")) objectUrl = src;
      if (abort.signal.aborted) URL.revokeObjectURL(objectUrl);
      else setUrl(src);
    }
    void load().catch(() => { if (!abort.signal.aborted) setFailed(true); });
    return () => {
      audio?.pause();
      abort.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [file, id]);

  if (failed) return <p role="alert">Preview unavailable</p>;
  return <div>
    <button type="button" className={styles.ghostButton} disabled={!url} onClick={() => {
      const audio = media.current;
      if (!audio) return;
      if (audio.paused) void audio.play().catch(() => setFailed(true));
      else audio.pause();
    }}>{playing ? "Ⅱ Pause preview" : "▶ Play preview"}</button>
    <audio ref={media} hidden onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} preload="metadata" src={url || undefined} aria-label="Track preview"
    onError={() => setFailed(true)}
    onPlay={() => {
      setPlaying(true);
      if ("BroadcastChannel" in window) {
        const channel = new BroadcastChannel("mygallery.audio");
        channel.postMessage("preview");
        channel.close();
      }
    }} />
  </div>;
}

export default function MusicLibrary({ onClose }: { onClose: () => void }) {
  const [today, setToday] = useState<string | null>(null);
  const [sample, setSample] = useState<File | null>(null);
  const [tracks, setTracks] = useState<MusicTrack[] | null>(null);
  const [editing, setEditing] = useState<MusicTrack | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  function reload() {
    return Promise.all([listMusic(), todayMusic()]).then(([items, assignment]) => {
      setTracks(items);
      setToday(assignment.id);
    });
  }
  useEffect(() => {
    void reload().catch(() => setError("Could not load the music library."));
  }, []);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
      await reload();
      setEditing(null);
    } catch (e) { void listMusic().then(setTracks).catch(() => {}); setError(e instanceof Error ? e.message : "Music library unavailable."); }
    finally { setBusy(false); }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const metadata = {title: String(data.get("title")).trim(), artist: String(data.get("artist")).trim(),
      enabled: data.has("enabled")};
    void run(async () => {
      if (editing) await editMusic(editing.id, metadata);
      else {
        const file = data.get("file");
        if (!(file instanceof File)) throw new Error("Choose an audio file.");
        await addMusic(file, metadata, data.has("authorized"));
      }
      setSample(null);
      form.reset();
    });
  }
  return <AdminModal label="Music library" busy={busy} onClose={onClose}>
    <h2 className={styles.dialogTitle}>Music library</h2>
    {error && <p role="alert" className={styles.errorBanner}>{error}</p>}
    <p className={styles.stateText}>{tracks ? tracks.length + " tracks · " + tracks.filter(t => t.enabled).length + " enabled" : "Loading…"}</p>
    {tracks && <div className={styles.musicRow}>
      <div><strong>{today ? "Manual" : "Random per visitor"}</strong>
        {today && <> · {tracks.find(track => track.id === today)?.title}</>}
        <br/><small>Today ends at 00:00 UTC</small>
      </div>
      {today && <button type="button" disabled={busy} className={styles.primaryButton}
        onClick={() => void run(() => setTodayMusic(null))}>Restore random</button>}
    </div>}
    {tracks?.map(track => <div key={track.id} className={styles.musicRow}>
      <div><strong>{track.title}</strong> · {track.artist}<br/><small>{!track.ready ? "Incomplete upload" : track.enabled ? "Enabled" : "Disabled"}</small></div>
      {track.ready && track.enabled && today !== track.id && <button type="button" className={styles.ghostButton}
        disabled={busy} onClick={() => void run(() => setTodayMusic(track.id))}>
        Set as Today&apos;s Soundtrack
      </button>}
      <button disabled={busy || !track.ready} className={styles.ghostButton} onClick={() => { setSample(null); setEditing(track); }}>Edit</button>
      <button disabled={busy} className={styles.ghostButton} onClick={() => {
        if (window.confirm("Delete " + track.title + "?")) void run(() => removeMusic(track.id));
      }}>Delete</button>
    </div>)}
    <form key={editing?.id ?? "add"} onSubmit={save}>
      <fieldset disabled={busy} className={styles.musicForm}>
        <legend>{editing ? "Edit track" : "Add track"}</legend>
        <label className={styles.field}>Song title<input className={styles.input} name="title" defaultValue={editing?.title} maxLength={160} required /></label>
        <label className={styles.field}>Artist<input className={styles.input} name="artist" defaultValue={editing?.artist} maxLength={160} required /></label>
        {!editing && <>
          <label className={styles.field}>Audio file · MP3 or WAV, up to 20 MiB<input type="file" name="file" accept=".mp3,.wav" onChange={event => {
            const file = event.target.files?.[0];
            setSample(null);
            if (file && /\.(mp3|wav)$/i.test(file.name) && file.size <= 20 * 1024 * 1024)
              setSample(file);
          }} required /></label>
          <label><input type="checkbox" name="authorized" required /> I have permission to play this recording on this website.</label>
        </>}
        {(editing || sample) && <Preview key={editing?.id ?? sample?.name} file={sample} id={editing?.id} />}
        <label><input type="checkbox" name="enabled" defaultChecked={editing?.enabled ?? false} /> Enabled for visitors</label>
        <div className={styles.dashboardActions}>
          <button className={styles.primaryButton}>{busy ? "Saving…" : editing ? "Save changes" : "Add track"}</button>
          {editing && <button type="button" className={styles.ghostButton} onClick={() => setEditing(null)}>Cancel edit</button>}
          <button type="button" className={styles.ghostButton} onClick={onClose}>Close</button>
        </div>
      </fieldset>
    </form>
  </AdminModal>;
}
