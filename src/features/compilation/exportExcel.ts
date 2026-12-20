import { format } from "date-fns";
import type { Cell, ImageRange } from "exceljs";
import {
  coverage,
  fieldLabel,
  fileStem,
  loadPhotos,
  saveBlob,
  type CompiledRow,
  type ExportResult,
  type FieldKey,
  type SectionKey,
  SUMMARY_FIELDS,
} from "./model";

// Mild, brand-tinted palette (ARGB).
const GREEN = "FF003922";
const GREEN_SOFT = "FFEAF4EF";
const ZEBRA = "FFF7FAF8";
const ORANGE_SOFT = "FFFFF1E6";
const ORANGE_TEXT = "FFCB4E01";
const AMBER_SOFT = "FFFFF7E0";
const RED_SOFT = "FFFDECEC";
const LINE = "FFE5E7EB";
const MUTED = "FF6B7280";

const fill = (argb: string) => ({
  type: "pattern" as const,
  pattern: "solid" as const,
  fgColor: { argb },
});
const thin = { style: "thin" as const, color: { argb: LINE } };
const border = { top: thin, bottom: thin, left: thin, right: thin };

interface Column {
  key: string;
  header: string;
  width: number;
  value: (r: CompiledRow, i: number) => string | number | null;
  style?: (cell: Cell, r: CompiledRow) => void;
  center?: boolean;
}

// Spreadsheet columns per field; the name (and #) are always included.
const FIELD_COLUMNS: Partial<Record<FieldKey, Column[]>> = {
  representing: [
    {
      key: "representing",
      header: "Representing LGA",
      width: 22,
      value: (r) => r.representingLga,
      style: (c) => {
        c.fill = fill(ORANGE_SOFT);
        c.font = { bold: true, color: { argb: ORANGE_TEXT } };
      },
    },
  ],
  reference: [
    {
      key: "reference",
      header: "Reference",
      width: 16,
      value: (r) => r.referenceCode,
    },
  ],
  lga: [
    {
      key: "lga",
      header: "LGA of origin",
      width: 20,
      value: (r) => r.lga,
    },
  ],
  dob: [
    {
      key: "dob",
      header: "Date of birth",
      width: 15,
      value: (r) => r.dateOfBirth,
    },
  ],
  age: [
    {
      key: "age",
      header: "Age",
      width: 7,
      center: true,
      value: (r) => r.age ?? "—",
    },
  ],
  email: [{ key: "email", header: "Email", width: 32, value: (r) => r.email }],
  phone: [{ key: "phone", header: "Phone", width: 16, value: (r) => r.phone }],
  education: [
    {
      key: "education",
      header: "Education",
      width: 18,
      value: (r) => r.education,
    },
  ],
  institution: [
    {
      key: "institution",
      header: "Institution",
      width: 28,
      value: (r) => r.institution,
    },
  ],
  occupation: [
    {
      key: "occupation",
      header: "Occupation",
      width: 20,
      value: (r) => r.occupation,
    },
  ],
  talents: [
    { key: "talents", header: "Talents", width: 40, value: (r) => r.talents },
  ],
  languages: [
    {
      key: "languages",
      header: "Languages",
      width: 24,
      value: (r) => r.languages,
    },
  ],
  initiative: [
    {
      key: "initiative",
      header: "Initiative",
      width: 48,
      value: (r) => r.initiative,
    },
  ],
  why: [
    {
      key: "why",
      header: "Why she should be Mbopo",
      width: 60,
      value: (r) => r.why,
    },
  ],
  total: [
    {
      key: "total",
      header: "Total score",
      width: 12,
      value: (r) => r.total ?? "—",
      style: (c) => {
        c.font = { bold: true, color: { argb: GREEN } };
        c.numFmt = "0.00";
      },
    },
  ],
  average: [
    {
      key: "average",
      header: "Average",
      width: 10,
      value: (r) => r.average ?? "—",
      style: (c) => (c.numFmt = "0.00"),
    },
    {
      key: "judges",
      header: "Judges",
      width: 9,
      center: true,
      value: (r) => r.judges,
    },
  ],
};

export async function downloadExcel(
  title: string,
  rows: CompiledRow[],
  fields: FieldKey[],
  sections: SectionKey[],
): Promise<ExportResult> {
  const has = (k: SectionKey) => sections.includes(k);
  const withPhoto =
    fields.includes("photo") && (has("summary") || has("profiles"));
  const [{ default: ExcelJS }, photos] = await Promise.all([
    import("exceljs"),
    withPhoto ? loadPhotos(rows, 160) : Promise.resolve(null),
  ]);
  const wb = new ExcelJS.Workbook();
  wb.creator = "Mbopo Akwa Ibom";
  wb.created = new Date();
  const cov = coverage(rows);

  // One workbook image per contestant, shared by every sheet that shows it.
  const imageIds = new Map<string, number>();
  const imageId = (r: CompiledRow) => {
    const img = photos?.map.get(r.id);
    if (!img) return null;
    if (!imageIds.has(r.id))
      imageIds.set(r.id, wb.addImage({ base64: img, extension: "jpeg" }));
    return imageIds.get(r.id)!;
  };

  const columnsFor = (keys: FieldKey[]): Column[] => {
    const cols: Column[] = [
      { key: "n", header: "#", width: 5, center: true, value: (_, i) => i + 1 },
      ...(withPhoto
        ? [{ key: "photo", header: "Photo", width: 11, value: () => null }]
        : []),
      {
        key: "name",
        header: "Full name",
        width: 28,
        value: (r) => r.name,
        style: (c) => (c.font = { bold: true }),
      },
      ...keys.flatMap((k) => FIELD_COLUMNS[k] ?? []),
    ];
    // Flag changed LGAs when both are shown.
    if (keys.includes("representing") && keys.includes("lga")) {
      cols.splice(cols.findIndex((c) => c.key === "lga") + 1, 0, {
        key: "changed",
        header: "Changed?",
        width: 11,
        center: true,
        value: (r) => (r.representingLga !== r.lga ? "Yes" : "No"),
        style: (c, r) => {
          if (r.representingLga !== r.lga)
            c.font = { bold: true, color: { argb: ORANGE_TEXT } };
        },
      });
    }
    return cols;
  };

  const tableSheet = (name: string, columns: Column[]) => {
    const ws = wb.addWorksheet(name, {
      views: [{ state: "frozen", ySplit: 4 }],
      pageSetup: {
        orientation: "landscape",
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
      },
    });
    ws.columns = columns.map(({ key, width }) => ({ key, width }));
    const last = ws.getColumn(columns.length).letter;

    ws.mergeCells(`A1:${last}1`);
    const t = ws.getCell("A1");
    t.value = `${title} — ${name}`;
    t.font = { bold: true, size: 16, color: { argb: GREEN } };
    t.fill = fill(GREEN_SOFT);
    t.alignment = { vertical: "middle", indent: 1 };
    ws.getRow(1).height = 30;

    ws.mergeCells(`A2:${last}2`);
    const st = ws.getCell("A2");
    st.value = [
      `Compiled ${format(new Date(), "d MMMM yyyy")}`,
      `${rows.length} contestants`,
      `${cov.covered} of ${cov.totalLgas} LGAs represented`,
    ].join(" · ");
    st.font = { italic: true, size: 10, color: { argb: MUTED } };
    st.fill = fill(GREEN_SOFT);
    st.alignment = { indent: 1 };

    const head = ws.getRow(4);
    columns.forEach((c, i) => {
      const cell = head.getCell(i + 1);
      cell.value = c.header;
      cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = fill(GREEN);
      cell.alignment = {
        vertical: "middle",
        horizontal: c.center ? "center" : "left",
        wrapText: true,
      };
      cell.border = border;
    });
    head.height = 24;

    const photoCol = columns.findIndex((c) => c.key === "photo"); // 0-based
    rows.forEach((r, i) => {
      const rowNo = 5 + i;
      const row = ws.getRow(rowNo);
      // Excel doesn't grow rows for wrapped text by itself.
      const lines = Math.max(
        1,
        ...columns.map((c) =>
          Math.ceil(String(c.value(r, i) ?? "").length / c.width),
        ),
      );
      row.height = Math.min(409, Math.max(withPhoto ? 60 : 22, lines * 15));
      columns.forEach((c, ci) => {
        const cell = row.getCell(ci + 1);
        cell.value = c.value(r, i);
        cell.border = border;
        cell.alignment = {
          vertical: "middle",
          horizontal: c.center ? "center" : "left",
          wrapText: true,
        };
        if (i % 2) cell.fill = fill(ZEBRA);
        c.style?.(cell, r);
      });

      const id = photoCol >= 0 ? imageId(r) : null;
      if (id != null) {
        // Anchored to both corners of its cell (twoCellAnchor) — the form
        // Excel, Numbers, Google Sheets and LibreOffice all display.
        ws.addImage(id, {
          tl: { col: photoCol + 0.08, row: rowNo - 1 + 0.06 },
          br: { col: photoCol + 0.92, row: rowNo - 0.06 },
          editAs: "oneCell",
          // exceljs' typings demand its internal Anchor class; plain
          // {col,row} is what its docs use and what it accepts at runtime.
        } as unknown as ImageRange);
      }
    });
    ws.autoFilter = { from: "A4", to: `${last}${4 + rows.length}` };
  };

  if (has("summary"))
    tableSheet(
      "Summary",
      columnsFor(fields.filter((k) => SUMMARY_FIELDS.includes(k))),
    );
  if (has("profiles")) tableSheet("Contestant profiles", columnsFor(fields));

  // ── LGA coverage
  if (has("coverage")) {
    const cs = wb.addWorksheet("LGA coverage", {
      views: [{ state: "frozen", ySplit: 2 }],
    });
    cs.columns = [
      { key: "lga", width: 26 },
      { key: "count", width: 10 },
      { key: "who", width: 60 },
    ];
    cs.mergeCells("A1:C1");
    const ct = cs.getCell("A1");
    ct.value = "LGA coverage";
    ct.font = { bold: true, size: 14, color: { argb: GREEN } };
    ct.fill = fill(GREEN_SOFT);
    cs.getRow(1).height = 26;
    const ch = cs.getRow(2);
    ["LGA", "Count", "Represented by"].forEach((h, i) => {
      const c = ch.getCell(i + 1);
      c.value = h;
      c.font = { bold: true, color: { argb: "FFFFFFFF" } };
      c.fill = fill(GREEN);
      c.border = border;
    });
    const lgas = [...new Set([...cov.byLga.keys(), ...cov.missing])].sort();
    lgas.forEach((lga, i) => {
      const who = cov.byLga.get(lga) ?? [];
      const row = cs.getRow(3 + i);
      row.values = {
        lga,
        count: who.length,
        who: who.map((w) => w.name).join(", ") || "Not represented",
      };
      const tone =
        who.length === 0 ? RED_SOFT : who.length > 1 ? AMBER_SOFT : GREEN_SOFT;
      row.eachCell({ includeEmpty: true }, (cell) => {
        cell.fill = fill(tone);
        cell.border = border;
        cell.alignment = { vertical: "middle", wrapText: true };
      });
      row.getCell("count").alignment = { horizontal: "center" };
    });
    const legend = cs.getRow(4 + lgas.length);
    legend.getCell(1).value =
      "Green: one contestant · Amber: shared · Red: not represented";
    legend.getCell(1).font = { italic: true, size: 9, color: { argb: MUTED } };
  }

  const buffer = await wb.xlsx.writeBuffer();
  saveBlob(
    new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    `${fileStem(title)}.xlsx`,
  );
  return { missingPhotos: photos?.failed ?? 0 };
}
