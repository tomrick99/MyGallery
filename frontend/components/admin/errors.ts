import { AdminApiError } from "@/lib/api/admin-client";

/** Maps sanitized backend error codes onto calm admin-facing messages. */
export function describeAdminError(error: unknown): string {
  if (!(error instanceof AdminApiError)) return "Something went wrong.";

  switch (error.code) {
    case "COLLECTION_CONFLICT":
      return "The collection changed. Refresh the library and try again.";
    case "COLLECTION_MISSING":
    case "NOT_FOUND":
      return "A collection or photograph is no longer available. Refresh the library.";
    case "PHOTO_ASSET_ALREADY_LINKED":
      return "This uploaded asset is already linked to a photo.";
    case "INVALID_UPLOADED_ASSET":
      return "The uploaded asset failed backend verification.";
    case "RATE_LIMITED":
      return `Too many requests.${error.retryAfter ? ` Try again in ${error.retryAfter}s.` : ""}`;
    case "MEDIA_PROVIDER_UNAVAILABLE":
      return "The media provider is temporarily unavailable. Try again shortly.";
    case "UPLOAD_TOO_LARGE":
      return "The file exceeds the upload limit.";
    case "NETWORK_ERROR":
      return "The admin API is unreachable.";
    case "PREVIEW_UPLOAD_FAILED":
      if (error.status === 422 || error.status === 415) return "Local preview cannot decode this file. Try a JPEG or PNG.";
      if (error.status === 403 || error.status === 401) return "Local upload authorization expired. Sign in again.";
      return error.status ? `Local upload failed (HTTP ${error.status}).` : "Cannot reach the local preview server.";
    case "CLOUDINARY_UPLOAD_FAILED":
      if (!error.status) return "The browser could not reach Cloudinary. Check your connection or site policy.";
      if (error.status === 401 || error.status === 403) return `Cloudinary rejected the upload authorization (HTTP ${error.status}). Request a fresh signature.`;
      if (error.status === 413) return "The image exceeds the provider’s size limit.";
      return `Cloudinary rejected the upload (HTTP ${error.status}). Check the file format and upload preset.`;
    default:
      return error.message;
  }
}
