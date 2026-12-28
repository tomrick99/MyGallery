"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { dailySong, type Song } from "@/lib/api/music";
import styles from "./Soundtrack.module.css";

const key = "mygallery.soundtrack.v1";
type Entry = { date: string; id: string };
type Choice = Entry & { paused: boolean; history?: Entry[] };

function day(offset: number) {
  const now = new Date();
  now.setDate(now.getDate() + offset);
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].join("-");
}

function readChoice(): Choice | null {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "null");
    return typeof value?.date === "string" && typeof value.paused === "boolean" &&
      typeof value.id === "string" && /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(value.id) ? value : null;
  } catch { return null; }
}

function writeChoice(choice: Choice) {
  try { localStorage.setItem(key, JSON.stringify(choice)); } catch { /* Storage may be disabled. */ }
}

// Schedule on the audio clock so fades continue in background tabs.
function connect(audio: HTMLAudioElement) {
  const context = new AudioContext();
  const volume = context.createGain();
  volume.gain.value = 0;
  const source = context.createMediaElementSource(audio);
  source.connect(volume).connect(context.destination);

  function schedule() {
    const { duration, currentTime, playbackRate } = audio;
    if (!Number.isFinite(duration) || duration <= 0 || playbackRate <= 0) return;
    const now = context.currentTime;
    const fade = Math.min(1.5, duration / 2);
    const gain = volume.gain;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(Math.max(0, Math.min(1, currentTime / fade, (duration - currentTime) / fade)), now);
    if (currentTime < fade) gain.linearRampToValueAtTime(1, now + (fade - currentTime) / playbackRate);
    if (currentTime < duration - fade) gain.setValueAtTime(1, now + (duration - fade - currentTime) / playbackRate);
    gain.linearRampToValueAtTime(0, now + Math.max(0, duration - currentTime) / playbackRate);
  }
  const events = ["playing", "seeked", "durationchange", "ratechange"];
  events.forEach(event => audio.addEventListener(event, schedule));
  return {
    audio, context,
    dispose() {
      events.forEach(event => audio.removeEventListener(event, schedule));
      source.disconnect();
      volume.disconnect();
      void context.close();
    },
  };
}

function avoidSafariToolbar(player: HTMLElement) {
  const viewport = window.visualViewport;
  const ua = navigator.userAgent;
  if (!viewport || !/iPhone/.test(ua) || !/Version\/\S+ Mobile\/\S+ Safari\//.test(ua) ||
      /CriOS|FxiOS|EdgiOS|OPiOS/.test(ua) || matchMedia("(display-mode: standalone)").matches) return;

  player.dataset.safari = "true";
  let lastY = window.scrollY;
  let timer = 0;
  let frame = 0;

  function compactToolbar() {
    if (!viewport) return false;
    const bounds = getComputedStyle(player, "::before");
    const small = parseFloat(bounds.height);
    const large = parseFloat(bounds.width);
    const range = large - small;
    const { height, scale, offsetTop } = viewport;
    return scale === 1 && innerWidth < innerHeight && range > 24 && range < 50 &&
      height >= large - 2 && height <= large + 2 && Math.abs(offsetTop) < 1;
  }

  function place() {
    if (!viewport) return;
    if (!compactToolbar()) {
      player.removeAttribute("data-tracking");
      player.style.removeProperty("--player-y");
      return;
    }

    // Safari clips fixed layers below the viewport. The compact pill's
    // center is 31px below the visible bottom in document coordinates.
    const size = player.offsetHeight;
    const top = Math.max(0, window.scrollY) + viewport.height + 31 - size / 2;
    const y = Math.min(top, document.body.offsetHeight - size);
    player.style.setProperty("--player-y", `${y}px`);
    player.dataset.tracking = "true";
  }

  function settle() {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    timer = window.setTimeout(() => {
      const y = window.scrollY;
      const height = viewport?.height;
      const offset = viewport?.offsetTop;
      frame = requestAnimationFrame(() => {
        if (y !== window.scrollY || height !== viewport?.height ||
            offset !== viewport?.offsetTop || Number(getComputedStyle(player).opacity) > 0) {
          settle();
          return;
        }
        place();
        delete player.dataset.scrolling;
      });
    }, 350);
  }

  function onScroll() {
    if (lastY === window.scrollY) return;
    lastY = window.scrollY;
    if (player.dataset.open === "true") return;
    player.dataset.scrolling = "true";
    settle();
  }

  function refresh() {
    if (player.dataset.open === "true") return;
    // A viewport resize can precede the first document scroll event.
    if (player.dataset.scrolling || compactToolbar() !== player.hasAttribute("data-tracking")) {
      player.dataset.scrolling = "true";
      settle();
    }
  }

  function onToggle() {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    delete player.dataset.scrolling;
    lastY = window.scrollY;
    refresh();
  }

  const toggle = new MutationObserver(onToggle);
  toggle.observe(player, { attributes: true, attributeFilter: ["data-open"] });
  const observer = new ResizeObserver(refresh);
  observer.observe(document.body);
  place();
  window.addEventListener("scroll", onScroll, { passive: true });
  viewport.addEventListener("resize", refresh);
  viewport.addEventListener("scroll", refresh);
  window.addEventListener("resize", refresh);
  window.addEventListener("orientationchange", refresh);
  window.addEventListener("pageshow", refresh);
  return () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
    toggle.disconnect();
    clearTimeout(timer);
    delete player.dataset.scrolling;
    delete player.dataset.safari;
    delete player.dataset.tracking;
    player.style.removeProperty("--player-y");
    window.removeEventListener("scroll", onScroll);
    viewport.removeEventListener("resize", refresh);
    viewport.removeEventListener("scroll", refresh);
    window.removeEventListener("resize", refresh);
    window.removeEventListener("orientationchange", refresh);
    window.removeEventListener("pageshow", refresh);
  };
}

function DailyPlayer() {
  const [song, setSong] = useState<Song | null>(null);
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const player = useRef<HTMLElement>(null);
  const graph = useRef<ReturnType<typeof connect> | null>(null);
  const media = useRef<HTMLAudioElement>(null);
  const choice = useRef<Choice | null>(null);

  useEffect(() => {
    const abort = new AbortController();
    async function assign() {
      const date = day(0);
      const saved = readChoice();
      const entries = [saved, ...(Array.isArray(saved?.history) ? saved.history : [])];
      function find(offset: number) {
        const entry = entries.find(item => item?.date === day(offset));
        return typeof entry?.id === "string" && /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(entry.id)
          ? entry.id : null;
      }
      const previous = find(-1);
      const older = find(-2);
      const next = await dailySong(find(0), previous, older, abort.signal);
      if (abort.signal.aborted) return;
      if (!next) { setSong(null); return; }
      const history = [];
      if (previous) history.push({ date: day(-1), id: previous });
      if (older) history.push({ date: day(-2), id: older });
      choice.current = { date, id: next.personalId, history, paused: readChoice()?.paused ?? false };
      writeChoice(choice.current);
      setSong(old => old?.id === next.id ? { ...next, url: old.url } : next);
    }
    function refresh() {
      if (document.hidden) return;
      const pending = navigator.locks
        ? navigator.locks.request(key, { signal: abort.signal }, assign)
        : assign();
      void pending.catch(() => {});
    }
    refresh();
    const timer = window.setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      abort.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    function collapse(event: Event) {
      if (!player.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", collapse, true);
    document.addEventListener("focusin", collapse);
    return () => {
      document.removeEventListener("pointerdown", collapse, true);
      document.removeEventListener("focusin", collapse);
    };
  }, [open]);

  const url = song?.url;
  useEffect(() => {
    if (url && player.current) return avoidSafariToolbar(player.current);
  }, [url]);

  useEffect(() => {
    const audio = media.current;
    if (!audio) return;
    if (graph.current?.audio !== audio) {
      graph.current?.dispose();
      graph.current = connect(audio);
    }
    if (!choice.current?.paused && graph.current.context.state === "running")
      void audio.play().catch(() => {});
    return () => audio?.pause();
  }, [url]);

  useEffect(() => () => {
    graph.current?.dispose();
    graph.current = null;
  }, []);

  function changePlayback() {
    const audio = media.current;
    if (!audio || !choice.current) return;
    const pause = !audio.paused;
    choice.current.paused = pause;
    const latest = readChoice() ?? choice.current;
    writeChoice({ ...latest, paused: pause });
    if (pause) audio.pause();
    else {
      if (audio.error) audio.load();
      setFailed(false);
      const context = graph.current?.context;
      if (!context) return;
      void Promise.all([context.resume(), audio.play()]).catch(() => {
        audio.pause();
        setPlaying(false);
      });
    }
  }
  useEffect(() => {
    if (!("BroadcastChannel" in window)) return;
    const channel = new BroadcastChannel("mygallery.audio");
    channel.onmessage = () => media.current?.pause();
    return () => channel.close();
  }, []);

  if (!song) return null;
  return <aside ref={player} data-open={open} className={styles.player} aria-label="Daily soundtrack">
    <audio crossOrigin="anonymous" ref={media} src={song.url} loop preload="none" onPlaying={() => setPlaying(true)}
      onPause={() => setPlaying(false)} onError={() => { setFailed(true); setPlaying(false); }} />
    <section inert={!open} className={styles.panel}>
      <button onClick={changePlayback} aria-label={playing ? "Pause" : failed ? "Retry playback" : "Play"}>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d={playing ? "M3 2h3v12H3zM10 2h3v12h-3z" : "M4 2v12l10-6z"} />
        </svg>
      </button>
      <div>
      <strong title={song.title}>{song.title}</strong>
        <span title={song.artist}>{failed ? "Audio unavailable" : song.artist}</span>
      </div>
    </section>
    <button className={styles.toggle} aria-expanded={open}
      aria-label={open ? "Collapse soundtrack" : "Open daily soundtrack"}
      onClick={() => setOpen(!open)}>♪</button>
  </aside>;
}

export default function Soundtrack() {
  const path = usePathname();
  return path === "/admin" || path.startsWith("/admin/") ? null : <DailyPlayer />;
}
