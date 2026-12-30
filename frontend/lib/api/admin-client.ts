/**
 * Browser-side admin API client.
 *
 * Deliberately separate from the server-only public client (lib/api/client.ts)
 * — this module is used by Client Components under /admin.
 *
 * Security model:
 * - every Spring request uses credentials: "include"; the HttpOnly session
 *   cookie is owned entirely by the browser/backend
 * - the CSRF token lives in module memory only — never localStorage,
 *   sessionStorage, IndexedDB, or document.cookie
 * - mutations carry the backend-provided CSRF header name; a single
 *   CSRF_INVALID triggers one token refresh + one retry, never a loop
 * - Cloudinary upload goes browser → Cloudinary directly, without Spring
 *   credentials
 */

import { collectionSlug } from "@/lib/admin/collectionSlug";
import type {
  AdminCollection,
  CollectionInput,
  PhotoFilters,
  UploadInfo,
  AdminPhoto,
  AdminPhotoPage,
  AdminSession,
  CreatePhotoInput,
  CsrfToken,
  PhotoMetadataInput,
  UploadSignature,
} from "@/types/admin";

const BASE_URL = process.env.NEXT_PUBLIC_ADMIN_API_BASE_URL;

/* ---------- errors ---------- */

export interface AdminFieldError {
  field: string;
  code: string;
  message: string;
}

export class AdminApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors?: AdminFieldError[];
  readonly retryAfter?: string | null;

  constructor(
    message: string,
    status: number,
    code: string,
    fieldErrors?: AdminFieldError[],
    retryAfter?: string | null,
  ) {
    super(message);
    this.name = "AdminApiError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
    this.retryAfter = retryAfter;
  }
}

async function parseError(response: Response): Promise<AdminApiError> {
  let code = "UNKNOWN_ERROR";
  let message = `Request failed (${response.status})`;
  let fieldErrors: AdminFieldError[] | undefined;
  try {
    const body: unknown = await response.json();
    if (body && typeof body === "object") {
      const record = body as Record<string, unknown>;
      if (typeof record.code === "string") code = record.code;
      if (typeof record.message === "string") message = record.message;
      if (Array.isArray(record.fieldErrors)) {
        fieldErrors = record.fieldErrors as AdminFieldError[];
      }
    }
  } catch {
    // non-JSON error body — keep defaults
  }
  return new AdminApiError(
    message,
    response.status,
    code,
    fieldErrors,
    response.headers.get("Retry-After"),
  );
}

/* ---------- CSRF memory state + session-expiry hook ---------- */

let csrfToken: CsrfToken | null = null;

let unauthorizedHandler: (() => void) | null = null;

/** Registered by AdminShell; invoked on any 401 to return UI to login. */
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

/** Drops the in-memory CSRF token (logout / session expiry). */
export function clearAdminMemoryState(): void {
  csrfToken = null;
}

/* ---------- core request ---------- */

function baseUrl(): string {
  if (BASE_URL === "same-origin") return "";
  if (!BASE_URL) {
    throw new AdminApiError(
      "NEXT_PUBLIC_ADMIN_API_BASE_URL is not configured.",
      0,
      "CONFIGURATION_MISSING",
    );
  }
  if (process.env.NODE_ENV === "development" && typeof window !== "undefined") {
    const loopback = new Set(["localhost", "127.0.0.1", "[::1]"]);
    if (loopback.has(new URL(BASE_URL).hostname) && loopback.has(window.location.hostname)) {
      return "";
    }
  }
  return BASE_URL.replace(/\/+$/, "");
}

async function request<T>(
  path: string,
  init: RequestInit = {},
  includeCsrf = false,
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(init.headers as Record<string, string> | undefined),
  };
  if (includeCsrf) {
    if (!csrfToken) {
      throw new AdminApiError("CSRF token missing.", 0, "CSRF_MISSING");
    }
    headers[csrfToken.headerName] = csrfToken.token;
  }

  let response: Response;
  try {
    response = await fetch(`${baseUrl()}${path}`, {
      credentials: "include",
      ...init,
      headers,
    });
  } catch {
    throw new AdminApiError("Admin API is unreachable.", 0, "NETWORK_ERROR");
  }

  if (response.status === 401) {
    unauthorizedHandler?.();
  }
  if (!response.ok) {
    throw await parseError(response);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return response.json() as Promise<T>;
}

async function mutation<T>(
  path: string,
  method: "POST" | "PUT" | "DELETE",
  body?: unknown,
): Promise<T> {
  const execute = () =>
    request<T>(
      path,
      {
        method,
        headers:
          body !== undefined
            ? { "Content-Type": "application/json" }
            : undefined,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      },
      true,
    );

  try {
    return await execute();
  } catch (error) {
    if (
      error instanceof AdminApiError &&
      error.status === 403 &&
      error.code === "CSRF_INVALID"
    ) {
      await refreshCsrf();
      return execute(); // retry exactly once
    }
    throw error;
  }
}

/* ---------- CSRF + session ---------- */

export async function refreshCsrf(): Promise<void> {
  csrfToken = await request<CsrfToken>("/api/v1/admin/csrf");
}

export function getSession(): Promise<AdminSession> {
  return request<AdminSession>("/api/v1/admin/session");
}

export async function login(
  username: string,
  password: string,
): Promise<void> {
  if (!csrfToken) {
    await refreshCsrf();
  }
  await mutation("/api/v1/admin/session", "POST", { username, password });
  // The backend rotates the session id on login (fixation protection), so
  // the pre-login CSRF token is stale — always replace it immediately.
  await refreshCsrf();
}

export async function logout(): Promise<void> {
  try {
    await mutation("/api/v1/admin/session", "DELETE");
  } finally {
    clearAdminMemoryState();
  }
}

/* ---------- admin photos ---------- */

const PAGE_SIZE = 24;

export function listPhotos(page: number, filters: PhotoFilters = {}): Promise<AdminPhotoPage> {
  const params = new URLSearchParams({ page: String(page), size: String(PAGE_SIZE) });
  for (const [key, value] of Object.entries(filters)) {
    if (value) params.set(key, value);
  }
  return request<AdminPhotoPage>("/api/v1/admin/photos?" + params);
}

export const uploadInventory = () => request<UploadInfo[]>("/api/v1/admin/photos/inventory");

type SharedMetadata = Partial<Pick<PhotoMetadataInput,
  "location" | "takenAt" | "camera" | "lens" | "visibility" | "featured">>;

export const batchEdit = (photoIds: string[], fields: SharedMetadata) =>
  mutation<void>("/api/v1/admin/photos/batch", "PUT", { ...fields, photoIds });

const collectionsPath = "/api/v1/admin/collections";
export const listCollections = () => request<AdminCollection[]>(collectionsPath);
export async function saveCollection(
  existing: AdminCollection | null,
  input: Omit<CollectionInput, "slug">,
  collections: AdminCollection[],
) {
  if (existing) {
    return mutation<void>(collectionsPath + "/" + encodeURIComponent(existing.id), "PUT",
      { ...input, slug: existing.slug });
  }

  const taken = new Set(collections.map(c => c.slug));
  for (let attempt = 0; ; attempt++) {
    const slug = collectionSlug(input.name, taken);
    try {
      return await mutation<{ id: string }>(collectionsPath, "POST", { ...input, slug });
    } catch (error) {
      // Another tab may have claimed the same address since the dashboard loaded.
      if (!(error instanceof AdminApiError) || error.code !== "COLLECTION_CONFLICT" || attempt >= 2) throw error;
      const latest = await listCollections();
      if (!latest.some(c => c.slug === slug)) throw error;
      latest.forEach(c => taken.add(c.slug));
    }
  }
}
export const deleteCollection = (id: string) =>
  mutation<void>(collectionsPath + "/" + encodeURIComponent(id), "DELETE");
export const changeMembers = (id: string, photoIds: string[], add: boolean) =>
  mutation<void>(collectionsPath + "/" + encodeURIComponent(id) + "/members", "PUT", { photoIds, add });

export function updatePhoto(
  id: string,
  input: PhotoMetadataInput & { collectionChanges: Record<string, boolean>; membershipsOnly: boolean },
): Promise<AdminPhoto> {
  return mutation<AdminPhoto>(
    `/api/v1/admin/photos/${encodeURIComponent(id)}`,
    "PUT",
    input,
  );
}

export function deletePhoto(id: string): Promise<void> {
  return mutation<void>(
    `/api/v1/admin/photos/${encodeURIComponent(id)}`,
    "DELETE",
  );
}

/* ---------- direct upload ---------- */

export interface UploadSignatureRequest {
  fileName: string;
  contentType: string;
  bytes: number;
}

export function requestUploadSignature(
  input: UploadSignatureRequest,
): Promise<UploadSignature> {
  return mutation<UploadSignature>(
    "/api/v1/admin/uploads/signature",
    "POST",
    input,
  );
}

export function createPhoto(input: CreatePhotoInput): Promise<AdminPhoto> {
  return mutation<AdminPhoto>("/api/v1/admin/photos", "POST", input);
}

/**
 * Browser → Cloudinary direct upload via XHR (for real 0–100% progress).
 * Sends exactly the fields signed by Spring — nothing extra, nothing signed
 * in the browser, no Spring credentials.
 */
export const localMediaPreview = process.env.NEXT_PUBLIC_LOCAL_MEDIA === "true";

export function uploadPhotoBytes(
  signature: UploadSignature,
  file: File,
  onProgress: (percent: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    if (localMediaPreview) {
      if (!csrfToken || signature.cloudName !== "development-cloud") {
        reject(new AdminApiError("Local preview configuration mismatch.", 0, "PREVIEW_CONFIGURATION"));
        return;
      }
      xhr.open("POST", "/_preview/upload");
      xhr.setRequestHeader(csrfToken.headerName, csrfToken.token);
      xhr.setRequestHeader("X-Preview-Ticket", signature.signature);
    } else {
      if (signature.cloudName === "development-cloud") {
        reject(new AdminApiError("Photo uploads require the local simulator or a configured media provider.", 0, "PREVIEW_CONFIGURATION"));
        return;
      }
      xhr.open("POST", `https://api.cloudinary.com/v1_1/${signature.cloudName}/${signature.resourceType}/upload`);
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(
          Math.min(100, Math.round((event.loaded / event.total) * 100)),
        );
      }
    };
    const failed = () => reject(new AdminApiError("Photo transfer failed.", xhr.status,
      localMediaPreview ? "PREVIEW_UPLOAD_FAILED" : "CLOUDINARY_UPLOAD_FAILED"));
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
      } else {
        failed();
      }
    };
    xhr.onerror = failed;
    xhr.onabort = failed;

    const form = new FormData();
    form.append("file", file);
    form.append("api_key", signature.apiKey);
    form.append("timestamp", String(signature.timestamp));
    form.append("signature", signature.signature);
    form.append("public_id", signature.publicId);
    form.append("upload_preset", signature.uploadPreset);
    form.append("type", signature.type);
    form.append("overwrite", String(signature.overwrite));
    xhr.send(form);
  });
}

export interface MusicMetadata { title: string; artist: string; enabled: boolean }
export interface MusicTrack extends MusicMetadata { id: string; ready: boolean }
const musicPath = "/api/v1/admin/music";

export const listMusic = () => request<MusicTrack[]>(musicPath);
export const editMusic = (id: string, data: MusicMetadata) =>
  mutation<void>(musicPath + "/" + encodeURIComponent(id), "PUT", data);
export const removeMusic = (id: string) =>
  mutation<void>(musicPath + "/" + encodeURIComponent(id), "DELETE");

export async function addMusic(file: File, metadata: MusicMetadata, authorized: boolean) {
  const ticket = await mutation<{id: string; url: string; fields: Record<string,string>; local: boolean}>(
    musicPath + "/upload", "POST", { filename: file.name, bytes: file.size, authorized, title: metadata.title, artist: metadata.artist });
  if (ticket.local) {
    const contentType = file.name.toLowerCase().endsWith(".mp3") ? "audio/mpeg" : "audio/wav";
    await request(ticket.url, {method: "PUT", headers: {"Content-Type": contentType}, body: file}, true);
  } else {
    const body = new FormData();
    for (const [name, value] of Object.entries(ticket.fields)) body.append(name, value);
    body.append("file", file);
    const upload = await fetch(ticket.url, { method: "POST", body, credentials: "omit" });
    if (!upload.ok) throw new Error("Audio upload failed.");
  }
  await mutation<void>(musicPath + "/" + ticket.id, "POST", metadata);
}

export async function previewMusic(id: string, signal: AbortSignal) {
  const { url } = await request<{ url: string }>(
    musicPath + "/" + encodeURIComponent(id) + "/preview", { signal, cache: "no-store" });
  if (!url.startsWith("/")) return url;
  const response = await fetch(baseUrl() + url, { credentials: "include", signal });
  if (!response.ok) throw await parseError(response);
  return URL.createObjectURL(await response.blob());
}

export const todayMusic = () => request<{ id: string | null; date: string }>(
  musicPath + "/today", { cache: "no-store" });

export const setTodayMusic = (id: string | null) => id
  ? mutation<void>(musicPath + "/today/" + encodeURIComponent(id), "PUT")
  : mutation<void>(musicPath + "/today", "DELETE");
