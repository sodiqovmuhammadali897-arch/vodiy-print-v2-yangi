import { auth } from "./firebase";

// A photo on an offer (2026-11-29, the owner: gift box rasmi taklifda,
// «sifatini yo'qotmasdan», katta MB ham, Ctrl+V bilan ham). The file goes to
// the VPS exactly as it is (meta-webhook/photos.js); the offer keeps the link.
export type OfferPhoto = { url: string; w?: number; h?: number; name?: string };

export const PHOTO_MAX_MB = 40;
const OK_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/heic", "image/heif"];

// Why a file can't be used, or null.
export function photoProblem(f: { type: string; size: number }): string | null {
  if (f.type && !OK_TYPES.includes(f.type)) return "Bu rasm emas — JPG, PNG yoki WEBP tanlang";
  if (f.size > PHOTO_MAX_MB * 1024 * 1024) return `Rasm ${PHOTO_MAX_MB} MB dan katta`;
  if (!f.size) return "Fayl bo'sh";
  return null;
}

// The first image on the clipboard (Ctrl+V of a copied picture or a screenshot).
export function imageFromClipboard(items: DataTransferItemList | null | undefined): File | null {
  if (!items) return null;
  for (const it of Array.from(items)) {
    if (it.kind === "file" && it.type.startsWith("image/")) {
      const f = it.getAsFile();
      if (f) return f.name && f.name !== "image.png" ? f : new File([f], `rasm-${Date.now()}.${(f.type.split("/")[1] || "png").replace("jpeg", "jpg")}`, { type: f.type });
    }
  }
  return null;
}

const sizeOf = (file: File): Promise<{ w: number; h: number } | null> =>
  new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({ w: img.naturalWidth, h: img.naturalHeight });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      resolve(null);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  });

// Uploads the file as it is; `onProgress` gets 0…1.
export async function uploadOfferPhoto(file: File, onProgress?: (p: number) => void): Promise<OfferPhoto> {
  const problem = photoProblem(file);
  if (problem) throw new Error(problem);
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw new Error("Qaytadan kiring");
  const dims = await sizeOf(file);
  const res = await new Promise<{ url: string }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/webhooks/photo");
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.setRequestHeader("Content-Type", "application/octet-stream");
    xhr.setRequestHeader("X-File-Name", encodeURIComponent(file.name || "rasm"));
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    xhr.onload = () => {
      let body: { url?: string; error?: string } = {};
      try {
        body = JSON.parse(xhr.responseText || "{}");
      } catch {
        // not JSON
      }
      if (xhr.status === 200 && body.url) resolve({ url: body.url });
      else reject(new Error(body.error || (xhr.status === 413 ? `Rasm ${PHOTO_MAX_MB} MB dan katta` : `Yuklab bo'lmadi (${xhr.status})`)));
    };
    xhr.onerror = () => reject(new Error("Internet uzildi — qayta urinib ko'ring"));
    xhr.send(file);
  });
  return { url: res.url, name: file.name, ...(dims || {}) };
}
