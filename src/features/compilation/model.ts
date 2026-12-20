import { format, parseISO } from "date-fns";
import type { Candidate } from "@/features/candidates/types";
import {
  educationLabel,
  eligibility,
  institutionLabel,
  occupationLabel,
} from "@/features/candidates/utils/derive";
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
  representingLga: string;
  dateOfBirth: string;
  age: number | null;
  email: string;
  phone: string;
  total: number | null;
  average: number | null;
  judges: number;
  education: string;
  institution: string;
  occupation: string;
  talents: string;
  languages: string;
  initiative: string;
  why: string;
}

const text = (value: string | null | undefined) => value?.trim() || "—";

export function toRow(c: Candidate, score?: ScoreSummary): CompiledRow {
  const dob = c.dateOfBirth
    ? format(parseISO(c.dateOfBirth), "d MMM yyyy")
    : "—";
  return {
    id: c.id,
    name: c.name,
    photo: c.photo,
    referenceCode: c.referenceCode ?? "—",
    representingLga: c.representingLga ?? c.lga ?? "—",
    dateOfBirth: dob,
    age: eligibility(c.dateOfBirth).age,
    email: c.email ?? "—",
    phone: c.phone ?? "—",
    total: score?.total ?? null,
    average: score?.average ?? null,
    judges: score?.judgesScored ?? 0,
    education: text(educationLabel(c)),
    institution: text(institutionLabel(c)),
    occupation: text(occupationLabel(c)),
    talents: text(c.talents),
    languages: text(c.languages),
    initiative: text(c.initiative),
    why: text(c.why),
  };
}

// A contestant's LGA of origin is deliberately left out: only the LGA they
// represent is published, so a change between the two stays internal.
// Fields that can be switched on or off for the preview and the downloads.
// The contestant's name is always included.
export const FIELDS = [
  { key: "photo", label: "Photo" },
  { key: "representing", label: "Representing LGA" },
  { key: "reference", label: "Reference" },
  { key: "dob", label: "Date of birth" },
  { key: "age", label: "Age" },
  { key: "email", label: "Email" },
  { key: "phone", label: "Phone" },
  { key: "education", label: "Education" },
  { key: "institution", label: "Institution" },
  { key: "occupation", label: "Occupation" },
  { key: "talents", label: "Talents" },
  { key: "languages", label: "Languages" },
  { key: "initiative", label: "Initiative" },
  { key: "why", label: "Why she should be Mbopo" },
  { key: "total", label: "Total score" },
  { key: "average", label: "Average · judges" },
] as const;
export type FieldKey = (typeof FIELDS)[number]["key"];
export const ALL_FIELDS: FieldKey[] = FIELDS.map((f) => f.key);
export const fieldLabel = (key: FieldKey) =>
  FIELDS.find((f) => f.key === key)!.label;

// Parts of the document that can be included or left out.
export const SECTIONS = [
  { key: "summary", label: "Summary", hint: "One compact table" },
  {
    key: "profiles",
    label: "Contestant profiles",
    hint: "Full details per contestant",
  },
  { key: "coverage", label: "LGA coverage", hint: "Who represents each LGA" },
] as const;
export type SectionKey = (typeof SECTIONS)[number]["key"];
export const ALL_SECTIONS: SectionKey[] = SECTIONS.map((s) => s.key);

// Compact fields that fit in the summary; profiles carry everything chosen.
export const SUMMARY_FIELDS: FieldKey[] = [
  "reference",
  "representing",
  "age",
  "total",
];

// Written answers that can run to several lines: shown full width in profiles.
export const LONG_FIELDS: FieldKey[] = [
  "talents",
  "languages",
  "initiative",
  "why",
];

// Plain-text value of a (non-photo) field.
export function fieldText(r: CompiledRow, key: FieldKey): string {
  switch (key) {
    case "representing":
      return r.representingLga;
    case "reference":
      return r.referenceCode;
    case "dob":
      return r.dateOfBirth;
    case "age":
      return r.age == null ? "—" : String(r.age);
    case "email":
      return r.email;
    case "phone":
      return r.phone;
    case "education":
    case "institution":
    case "occupation":
    case "talents":
    case "languages":
    case "initiative":
    case "why":
      return r[key];
    case "total":
      return fmt(r.total);
    case "average":
      return `${fmt(r.average)} · ${r.judges}`;
    default:
      return "";
  }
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
  const map = new Map(entries);
  // Contestants who have a photo that couldn't be loaded.
  const failed = rows.filter((r) => r.photo && !map.get(r.id)).length;
  return { map, failed };
}

export interface ExportResult {
  missingPhotos: number;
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
