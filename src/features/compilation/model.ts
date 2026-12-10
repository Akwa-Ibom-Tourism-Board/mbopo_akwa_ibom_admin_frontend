import { format, parseISO } from "date-fns";
import type { Candidate } from "@/features/candidates/types";
import { eligibility } from "@/features/candidates/utils/derive";
import { AKWA_IBOM_LGAS } from "@/lib/constants";

export interface ScoreSummary {
  total: number | null;
  average: number | null;
  judgesScored: number;
}

// One contestant as it appears in the compiled document.
export interface CompiledRow {
  id: string;
  name: string;
  photo: string | null;
  referenceCode: string;
  lga: string;
  representingLga: string;
  dateOfBirth: string;
  age: number | null;
  email: string;
  phone: string;
  total: number | null;
  average: number | null;
  judges: number;
}

export function toRow(c: Candidate, score?: ScoreSummary): CompiledRow {
  const dob = c.dateOfBirth
    ? format(parseISO(c.dateOfBirth), "d MMM yyyy")
    : "—";
  return {
    id: c.id,
    name: c.name,
    photo: c.photo,
    referenceCode: c.referenceCode ?? "—",
    lga: c.lga ?? "—",
    representingLga: c.representingLga ?? c.lga ?? "—",
    dateOfBirth: dob,
    age: eligibility(c.dateOfBirth).age,
    email: c.email ?? "—",
    phone: c.phone ?? "—",
    total: score?.total ?? null,
    average: score?.average ?? null,
    judges: score?.judgesScored ?? 0,
  };
}

export const fmt = (n: number | null, digits = 2) =>
  n == null ? "—" : n.toFixed(digits);

// How the chosen line-up covers the state's LGAs.
export function coverage(rows: CompiledRow[]) {
  const byLga = new Map<string, CompiledRow[]>();
  for (const r of rows)
    byLga.set(r.representingLga, [...(byLga.get(r.representingLga) ?? []), r]);
  return {
    byLga,
    missing: AKWA_IBOM_LGAS.filter((l) => !byLga.has(l)),
    shared: [...byLga.entries()].filter(([, list]) => list.length > 1),
    covered: AKWA_IBOM_LGAS.filter((l) => byLga.has(l)).length,
    totalLgas: AKWA_IBOM_LGAS.length,
  };
}

// A small, face-centred JPEG thumbnail from Cloudinary (falls back to the
// original URL elsewhere), loaded as a data URL so PDF/Excel can embed it.
function thumbUrl(url: string, size: number) {
  return url.includes("/image/upload/")
    ? url.replace(
        "/image/upload/",
        `/image/upload/c_fill,g_face,w_${size},h_${size},q_auto:good,f_jpg/`,
      )
    : url;
}

// Decode any image blob into a square, centre-cropped JPEG data URL.
async function toSquareJpeg(blob: Blob, size: number): Promise<string> {
  let source: CanvasImageSource & { width: number; height: number };
  try {
    source = await createImageBitmap(blob);
  } catch {
    // Some formats/browsers can't use createImageBitmap: decode via <img>.
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      source = img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  const w = source.width;
  const h = source.height;
  const side = Math.min(w, h);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(
    source,
    (w - side) / 2,
    (h - side) / 2,
    side,
    side,
    0,
    0,
    size,
    size,
  );
  return canvas.toDataURL("image/jpeg", 0.88);
}

export async function loadPhoto(
  url: string | null,
  size = 320,
): Promise<string | null> {
  if (!url) return null;
  // Face-cropped thumbnail first; the original if the account refuses
  // on-the-fly transformations (or the URL isn't a Cloudinary one).
  const candidates = [...new Set([thumbUrl(url, size), url])];
  for (const candidate of candidates) {
    try {
      const res = await fetch(candidate, { mode: "cors", cache: "no-store" });
      if (!res.ok) continue;
      return await toSquareJpeg(await res.blob(), size);
    } catch {
      // try the next candidate
    }
  }
  console.warn("Couldn't load contestant photo for export:", url);
  return null;
}

export async function loadPhotos(rows: CompiledRow[], size = 320) {
  const entries = await Promise.all(
    rows.map(async (r) => [r.id, await loadPhoto(r.photo, size)] as const),
  );
  return new Map(entries);
}

export async function loadAsset(url: string): Promise<string | null> {
  try {
    const blob = await (await fetch(url)).blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const fileStem = (title: string) =>
  `${
    title
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-") || "contestants"
  }-${format(new Date(), "yyyy-MM-dd")}`;
