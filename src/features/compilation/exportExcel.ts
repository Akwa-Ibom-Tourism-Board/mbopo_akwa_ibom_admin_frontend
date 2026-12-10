import { format } from "date-fns";
import {
  coverage,
  fileStem,
  loadPhotos,
  saveBlob,
  type CompiledRow,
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

export async function downloadExcel(title: string, rows: CompiledRow[]) {
  const [{ default: ExcelJS }, photos] = await Promise.all([
    import("exceljs"),
    loadPhotos(rows, 160),
  ]);
  const wb = new ExcelJS.Workbook();
  wb.creator = "Mbopo Akwa Ibom";
  wb.created = new Date();

  const fill = (argb: string) => ({
    type: "pattern" as const,
    pattern: "solid" as const,
    fgColor: { argb },
  });
  const border = {
    top: { style: "thin" as const, color: { argb: LINE } },
    bottom: { style: "thin" as const, color: { argb: LINE } },
    left: { style: "thin" as const, color: { argb: LINE } },
    right: { style: "thin" as const, color: { argb: LINE } },
  };

  // ── Sheet 1: contestants
  const ws = wb.addWorksheet("Contestants", {
    views: [{ state: "frozen", ySplit: 4 }],
    pageSetup: {
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  });
  const columns = [
    { header: "#", key: "n", width: 5 },
    { header: "Photo", key: "photo", width: 10 },
    { header: "Full name", key: "name", width: 26 },
    { header: "Reference", key: "ref", width: 16 },
    { header: "Representing LGA", key: "rep", width: 22 },
    { header: "LGA of origin", key: "lga", width: 20 },
    { header: "Changed?", key: "changed", width: 11 },
    { header: "Age", key: "age", width: 7 },
    { header: "Date of birth", key: "dob", width: 15 },
    { header: "Email", key: "email", width: 30 },
    { header: "Phone", key: "phone", width: 16 },
    { header: "Total score", key: "total", width: 12 },
    { header: "Average", key: "avg", width: 10 },
    { header: "Judges", key: "judges", width: 9 },
  ];
  ws.columns = columns.map(({ key, width }) => ({ key, width }));
  const last = String.fromCharCode(64 + columns.length);

  ws.mergeCells(`A1:${last}1`);
  const t = ws.getCell("A1");
  t.value = title;
  t.font = { bold: true, size: 16, color: { argb: GREEN } };
  t.fill = fill(GREEN_SOFT);
  t.alignment = { vertical: "middle", indent: 1 };
  ws.getRow(1).height = 30;

  const cov = coverage(rows);
  ws.mergeCells(`A2:${last}2`);
  const st = ws.getCell("A2");
  st.value = `Compiled ${format(new Date(), "d MMMM yyyy")} · ${rows.length} contestants · ${cov.covered} of ${cov.totalLgas} LGAs represented`;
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
      horizontal: i === 0 ? "center" : "left",
      wrapText: true,
    };
    cell.border = border;
  });
  head.height = 24;

  rows.forEach((r, i) => {
    const rowNo = 5 + i;
    const row = ws.getRow(rowNo);
    row.values = {
      n: i + 1,
      name: r.name,
      ref: r.referenceCode,
      rep: r.representingLga,
      lga: r.lga,
      changed: r.representingLga !== r.lga ? "Yes" : "No",
      age: r.age ?? "—",
      dob: r.dateOfBirth,
      email: r.email,
      phone: r.phone,
      total: r.total ?? "—",
      avg: r.average ?? "—",
      judges: r.judges,
    };
    row.height = 48;
    row.eachCell({ includeEmpty: true }, (cell, col) => {
      cell.border = border;
      cell.alignment = {
        vertical: "middle",
        horizontal: col === 1 || col === 8 || col === 14 ? "center" : "left",
        wrapText: true,
      };
      if (i % 2) cell.fill = fill(ZEBRA);
    });
    row.getCell("name").font = { bold: true };
    const rep = row.getCell("rep");
    rep.fill = fill(ORANGE_SOFT);
    rep.font = { bold: true, color: { argb: ORANGE_TEXT } };
    if (r.representingLga !== r.lga)
      row.getCell("changed").font = {
        bold: true,
        color: { argb: ORANGE_TEXT },
      };
    const total = row.getCell("total");
    total.font = { bold: true, color: { argb: GREEN } };
    total.numFmt = "0.00";
    row.getCell("avg").numFmt = "0.00";

    const img = photos.get(r.id);
    if (img) {
      const id = wb.addImage({ base64: img, extension: "jpeg" });
      ws.addImage(id, {
        tl: { col: 1.12, row: rowNo - 1 + 0.08 },
        ext: { width: 58, height: 58 },
      });
    }
  });
  ws.autoFilter = { from: "A4", to: `${last}${4 + rows.length}` };

  // ── Sheet 2: LGA coverage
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

  const buffer = await wb.xlsx.writeBuffer();
  saveBlob(
    new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    `${fileStem(title)}.xlsx`,
  );
}
