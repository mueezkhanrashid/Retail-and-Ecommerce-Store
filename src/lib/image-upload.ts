import { writeFile, mkdir } from "fs/promises";
import path from "path";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5MB

// Allowlist: MIME → canonical extension (extension derived from verified MIME).
export const ALLOWED_IMAGE_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};

/** Verify a file's real content by magic bytes (defence-in-depth). */
export function sniffMime(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "image/png";
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) return "image/gif";
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  if (buf.toString("ascii", 4, 8) === "ftyp" && /avif|avis/.test(buf.toString("ascii", 8, 12))) return "image/avif";
  return null;
}

export interface SaveResult { ok: true; url: string } 
export interface SaveError { ok: false; error: string; status: number }

/** Validate + persist an uploaded image. Returns a public /uploads URL. */
export async function saveUploadedImage(file: File | null, subdir = "uploads"): Promise<SaveResult | SaveError> {
  if (!file) return { ok: false, error: "No file provided", status: 400 };
  if (!ALLOWED_IMAGE_MIME[file.type]) return { ok: false, error: "Only JPG, PNG, WEBP, GIF or AVIF images are allowed.", status: 400 };
  if (file.size <= 0) return { ok: false, error: "Empty file.", status: 400 };
  if (file.size > MAX_UPLOAD_BYTES) return { ok: false, error: "Image must be 5MB or smaller.", status: 400 };

  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.length > MAX_UPLOAD_BYTES) return { ok: false, error: "Image must be 5MB or smaller.", status: 400 };

  const sniffed = sniffMime(bytes);
  if (!sniffed || !ALLOWED_IMAGE_MIME[sniffed]) return { ok: false, error: "File content is not a valid image.", status: 400 };

  const ext = ALLOWED_IMAGE_MIME[sniffed];
  const dir = path.join(process.cwd(), "public", subdir);
  await mkdir(dir, { recursive: true });
  const filename = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`;
  await writeFile(path.join(dir, filename), bytes);
  return { ok: true, url: `/${subdir}/${filename}` };
}
