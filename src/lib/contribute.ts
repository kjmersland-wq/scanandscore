import type { NutrientKey } from "./contributed-product";
import type { Lang } from "./i18n";
import { toProduct } from "./off";
import type { Product } from "./scoring";
import { getFamilyToken } from "./storage";

// Contributions go to the shared product database behind VITE_SCAN_API_URL (worker/app.py).
const API_BASE = (import.meta.env["VITE_SCAN_API_URL"] as string | undefined)
  ?.trim()
  .replace(/\/$/, "");

/** Without the scoring API there is no database to add to, so the option is hidden. */
export const CAN_CONTRIBUTE = !!API_BASE;

export interface ContributedProduct {
  ean: string;
  lang: Lang;
  name: string;
  brand: string;
  ingredients: string;
  nutrients: Partial<Record<NutrientKey, number>>;
  /** Small JPEG of the front, as a data URL. */
  image: string | null;
  /** Proof of the family login on this device, if any: the database marks the product "verified-family". */
  familyToken?: string | null;
}

export type SubmitOutcome = "added" | "exists" | "busy" | "failed";

export async function submitProduct(product: ContributedProduct): Promise<SubmitOutcome> {
  if (!API_BASE) return "failed";
  try {
    const response = await fetch(`${API_BASE}/api/products`, {
      method: "POST",
      // text/plain keeps this a simple request, so no CORS preflight is needed.
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: JSON.stringify({ ...product, familyToken: getFamilyToken() }),
      credentials: "omit",
    });
    if (response.status === 201) return "added";
    if (response.status === 409) return "exists";
    if (response.status === 429) return "busy";
    return "failed";
  } catch {
    return "failed";
  }
}

/**
 * The product a visitor added for this barcode, or null. Checked before Open Food Facts.
 * Never throws: when our database is unreachable the caller simply asks Open Food Facts.
 */
export async function fetchContributedProduct(ean: string): Promise<Product | null> {
  if (!API_BASE) return null;
  try {
    const response = await fetch(`${API_BASE}/api/products/${ean}`, {
      credentials: "omit",
      // Short: when our database is slow the visitor should not wait for it before Open Food Facts.
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) return null;
    const raw = (await response.json()) as Record<string, unknown>;
    return toProduct(ean, raw);
  } catch {
    return null;
  }
}

/**
 * Turns a camera photo into a JPEG data URL whose longest side is at most maxSide.
 * The photo is read upright (EXIF orientation applied) and never leaves the browser except as this copy.
 */
export async function photoToJpeg(file: File, maxSide: number, quality: number): Promise<string> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No canvas");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", quality);
  } finally {
    bitmap.close();
  }
}

/** Shrinks a data URL further (for the small copy that is stored with the product). */
export async function shrinkDataUrl(
  dataUrl: string,
  maxSide: number,
  quality: number,
): Promise<string> {
  const blob = await (await fetch(dataUrl)).blob();
  return photoToJpeg(new File([blob], "photo.jpg", { type: blob.type }), maxSide, quality);
}
