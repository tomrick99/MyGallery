import type { PhotoSummary } from "@/types/photo";

export type LightboxPhoto = Pick<
  PhotoSummary,
  "id" | "title" | "location" | "takenAt" | "aspectRatio" | "image"
>;
