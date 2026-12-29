import type { PhotoSummary } from "@/types/photo";
import { apiFetch, ApiError } from "./client";

interface CollectionInfo {
  name: string;
  slug: string;
  description: string | null;
}

interface CollectionSummary extends CollectionInfo {
  cover: PhotoSummary | null;
  photoCount: number;
}

interface Exhibition extends CollectionInfo {
  photos: PhotoSummary[];
}

export function getCollections() {
  return apiFetch<CollectionSummary[]>("/api/v1/collections", { cache: "no-store" });
}

export async function getCollection(slug: string) {
  if (slug.length > 100 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return null;
  try {
    return await apiFetch<Exhibition>("/api/v1/collections/" + slug, { cache: "no-store" });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}
