"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { AdminPhoto, AdminPhotoPage, AdminCollection, PhotoFilters, UploadInfo } from "@/types/admin";
import CollectionManager from "./CollectionManager";
import SelectedPhotos from "./SelectedPhotos";
import { listPhotos, listCollections, uploadInventory } from "@/lib/api/admin-client";
import { describeAdminError } from "./errors";
import MusicLibrary from "./MusicLibrary";
import AdminPhotoGrid from "./AdminPhotoGrid";
import AdminPhotoEditor from "./AdminPhotoEditor";
import AdminDeleteDialog from "./AdminDeleteDialog";
import AdminUploadPanel from "./AdminUploadPanel";
import styles from "./admin.module.css";

/**
 * AdminDashboard — photo list + pagination + editor/delete/upload modals.
 * PUBLIC and PRIVATE photos are both shown with restrained status labels.
 */
export default function AdminDashboard({
  username,
  logoutBusy,
  onLogout,
}: {
  username: string;
  logoutBusy: boolean;
  onLogout: () => void;
}) {
  const [page, setPage] = useState(0);
  const [data, setData] = useState<AdminPhotoPage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<AdminPhoto | null>(null);
  const [deleting, setDeleting] = useState<AdminPhoto | null>(null);
  const [musicOpen, setMusicOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);

  const [collections, setCollections] = useState<AdminCollection[]>([]);
  const [inventory, setInventory] = useState<UploadInfo[]>([]);
  const [filters, setFilters] = useState<PhotoFilters>({});
  const [selecting, setSelecting] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [managing, setManaging] = useState(false);
  const [organizing, setOrganizing] = useState(false);
  const request = useRef(0);

  const fetchPage = useCallback(async (target: number) => {
    const sequence = ++request.current;
    try {
      const [result, entries, uploads] = await Promise.all([
        listPhotos(target, filters), listCollections(), uploadInventory(),
      ]);
      if (sequence !== request.current) return;
      setCollections(entries);
      setInventory(uploads);
      // Deleting the last item of a non-zero page empties it — step back.
      if (result.items.length === 0 && result.page > 0) {
        setPage(Math.max(0, result.totalPages - 1));
        return;
      }
      setData(result);
      setError(null);
    } catch (err) {
      if (sequence === request.current) setError(describeAdminError(err));
    }
  }, [filters]);

  function filter(key: keyof PhotoFilters, value: string) {
    setPage(0);
    setSelected([]);
    setFilters(current => ({ ...current, [key]: value }));
  }

  useEffect(() => {
    // Defer the fetch kickoff past the synchronous effect body so the
    // resulting state updates are not cascading renders.
    const activeRequest = request;
    const timer = window.setTimeout(() => void fetchPage(page), filters.q ? 220 : 0);
    return () => {
      activeRequest.current++;
      window.clearTimeout(timer);
    };
  }, [page, fetchPage, filters.q]);

  // Initial load only: during page changes the previous grid stays visible.
  const loading = data === null && error === null;

  const rangeStart =
    data && data.totalElements > 0 ? data.page * data.size + 1 : 0;
  const rangeEnd = data
    ? Math.min((data.page + 1) * data.size, data.totalElements)
    : 0;

  return (
    <div className={styles.dashboard}>
      <header className={styles.dashboardHeader}>
        <div>
          <p className={styles.loginKicker}>MYGALLERY</p>
          <h1 className={styles.dashboardTitle}>ARCHIVE MANAGEMENT</h1>
          <p className={styles.dashboardUser}>{username}</p>
        </div>
        <nav className={styles.adminNav} aria-label="Admin actions">
          <button className={styles.primaryButton} onClick={() => setUploadOpen(true)}>
            Upload Photo
          </button>
          <button className={styles.ghostButton} onClick={() => setManaging(true)}>Collections</button>
          <button className={styles.ghostButton} onClick={() => setMusicOpen(true)}>Music library</button>
          <Link href="/" className={styles.ghostButton}>
            View Site
          </Link>
          <button
            type="button"
            className={styles.ghostButton}
            onClick={onLogout}
            disabled={logoutBusy}
          >
            {logoutBusy ? "Signing out…" : "Logout"}
          </button>
        </nav>
      </header>

      {error ? <p className={styles.errorBanner}>{error}</p> : null}

      <div className={styles.toolbar}>
        <input type="search" className={styles.input} aria-label="Search photos" maxLength={120}
          placeholder="Search photos" value={filters.q ?? ""}
          onChange={e => filter("q", e.target.value)} />
        <button className={styles.textButton} aria-expanded={showFilters}
          onClick={() => setShowFilters(!showFilters)}>
          Filters{filters.collectionId || filters.visibility || filters.featured ? " · on" : ""}
        </button>
        <button className={styles.textButton} aria-pressed={selecting} onClick={() => {
          setSelecting(!selecting);
          setSelected([]);
        }}>{selecting ? "Cancel" : "Select"}</button>
      </div>
      {showFilters && (
        <div className={styles.filters}>
          <select aria-label="Filter collection" className={styles.input} value={filters.collectionId ?? ""}
            onChange={e => filter("collectionId", e.target.value)}>
            <option value="">Any collection</option>
            {collections.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select aria-label="Filter visibility" className={styles.input} value={filters.visibility ?? ""}
            onChange={e => filter("visibility", e.target.value)}>
            <option value="">All visibility</option><option>PUBLIC</option><option>PRIVATE</option>
          </select>
          <select aria-label="Filter featured" className={styles.input} value={filters.featured ?? ""}
            onChange={e => filter("featured", e.target.value)}>
            <option value="">All frames</option><option value="true">Featured</option><option value="false">Not featured</option>
          </select>
        </div>
      )}
      {selecting && data && data.items.length > 0 && (
        <div className={styles.selection}>
          <button className={styles.ghostButton} onClick={() =>
            setSelected(Array.from(new Set([...selected, ...data.items.map(photo => photo.id)])).slice(0, 100))
          }>Select page</button>
          {selected.length > 0 && (
            <>
              <button className={styles.primaryButton} onClick={() => setOrganizing(true)}>
                Organize / edit ({selected.length})
              </button>
              <button className={styles.ghostButton} onClick={() => setSelected([])}>Clear selection</button>
            </>
          )}
          <span>Up to 100 photos</span>
        </div>
      )}
      {loading ? (
        <p className={styles.stateText}>Loading photos…</p>
      ) : !data || data.items.length === 0 ? (
        <div className={styles.emptyState}>
          <p className={styles.stateText}>No matching photos.</p>
          <button
            type="button"
            className={styles.primaryButton}
            onClick={() => setUploadOpen(true)}
          >
            Upload Photo
          </button>
        </div>
      ) : (
        <>
          <AdminPhotoGrid photos={data.items} onEdit={setEditing} selecting={selecting} selected={selected}
            onToggle={id => setSelected(current => current.includes(id)
              ? current.filter(key => key !== id) : [...current, id])} />
          <div className={styles.pagination}>
            <button
              type="button"
              className={styles.ghostButton}
              disabled={data.page <= 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
            >
              Previous
            </button>
            <span className={styles.paginationInfo}>
              {rangeStart}–{rangeEnd} of {data.totalElements}
            </span>
            <button
              type="button"
              className={styles.ghostButton}
              disabled={data.page >= data.totalPages - 1}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </button>
          </div>
        </>
      )}

      <details className={styles.storage}>
        <summary>Storage</summary>
        <p>{inventory.length
          ? `${inventory.reduce((sum, info) => sum + info.verifiedBytes, 0).toLocaleString()} bytes · ${inventory.length} verified originals. Excludes unknown sizes and derivatives.`
          : "No verified file sizes yet."}</p>
      </details>

      {managing && (
        <CollectionManager collections={collections} onClose={() => setManaging(false)} onSaved={() => {
          setManaging(false);
          filter("collectionId", "");
        }} />
      )}
      {organizing && (
        <SelectedPhotos ids={selected} collections={collections} onClose={() => setOrganizing(false)} onSaved={() => {
          setOrganizing(false);
          setSelecting(false);
          setSelected([]);
          void fetchPage(page);
        }} />
      )}
      {musicOpen && <MusicLibrary onClose={() => setMusicOpen(false)} />}
      {editing ? (
        <AdminPhotoEditor
          photo={editing}
          collections={collections}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void fetchPage(page);
          }}
          onDeleteRequest={(photo) => {
            setEditing(null);
            setDeleting(photo);
          }}
        />
      ) : null}

      {deleting ? (
        <AdminDeleteDialog
          photo={deleting}
          onCancel={() => setDeleting(null)}
          onDeleted={() => {
            setDeleting(null);
            setSelected(ids => ids.filter(id => id !== deleting.id));
            void fetchPage(page);
          }}
        />
      ) : null}

      {uploadOpen ? (
        <AdminUploadPanel
          collections={collections}
          inventory={inventory}
          onClose={() => setUploadOpen(false)}
          onSaved={() => {
            setPage(0);
            void fetchPage(0);
          }}
        />
      ) : null}
    </div>
  );
}
