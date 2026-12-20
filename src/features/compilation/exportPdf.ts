import { format } from "date-fns";
import akwaIbomLogo from "@/assets/akwa-ibom-logo-main.png";
import {
  coverage,
  fieldLabel,
  fieldText,
  fileStem,
  loadAsset,
  loadPhotos,
  LONG_FIELDS,
  type CompiledRow,
  type ExportResult,
  type FieldKey,
  type SectionKey,
  SUMMARY_FIELDS,
} from "./model";

// Brand palette, softened for print.
type RGB = [number, number, number];
const GREEN: RGB = [0, 57, 34];
const GREEN_SOFT: RGB = [234, 244, 239];
const ORANGE: RGB = [254, 98, 1];
const ORANGE_SOFT: RGB = [255, 241, 230];
const ORANGE_TEXT: RGB = [203, 78, 1];
const INK: RGB = [17, 25, 40];
const MUTED: RGB = [107, 114, 128];
const LINE: RGB = [229, 231, 235];
const ZEBRA: RGB = [247, 250, 248];

export async function downloadPdf(
  title: string,
  rows: CompiledRow[],
  fields: FieldKey[],
  sections: SectionKey[],
): Promise<ExportResult> {
  const on = (k: FieldKey) => fields.includes(k);
  const has = (k: SectionKey) => sections.includes(k);
  const withPhoto = on("photo") && (has("summary") || has("profiles"));
  const [{ jsPDF }, { default: autoTable }, photos, logo] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
    withPhoto ? loadPhotos(rows, 320) : Promise.resolve(null),
    loadAsset(akwaIbomLogo),
  ]);
  const photoOf = (id: string) => photos?.map.get(id) ?? null;

  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 14;
  const BOTTOM = H - 18;
  const cov = coverage(rows);

  // ── Cover header
  doc.setFillColor(...GREEN_SOFT);
  doc.rect(0, 0, W, 38, "F");
  doc.setFillColor(...ORANGE);
  doc.rect(0, 38, W, 1.2, "F");
  if (logo) doc.addImage(logo, "PNG", M, 8, 22, 22);
  const tx = logo ? M + 28 : M;
  doc.setTextColor(...GREEN);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.text(doc.splitTextToSize(title, W - tx - M)[0], tx, 17);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(...MUTED);
  const meta = [
    `Compiled ${format(new Date(), "d MMMM yyyy")}`,
    `${rows.length} contestant${rows.length === 1 ? "" : "s"}`,
    ...(on("representing")
      ? [`${cov.covered} of ${cov.totalLgas} LGAs represented`]
      : []),
  ];
  doc.text(meta.join("  ·  "), tx, 29);

  // Where the next section starts on the current page.
  let cursor = 42;
  const newPage = (heading: string) => {
    doc.addPage();
    doc.setFillColor(...GREEN);
    doc.rect(0, 0, W, 4, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(...GREEN);
    doc.text(heading, M, 15);
    return 22;
  };
  const lastTableY = () =>
    (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable
      .finalY;

  // ── Summary table
  if (has("summary")) {
    doc.setTextColor(...INK);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text("Summary", M, cursor + 8);

    const summary = SUMMARY_FIELDS.filter(on);
    const columns = [
      { header: "#", dataKey: "n" },
      ...(withPhoto ? [{ header: "", dataKey: "photo" }] : []),
      { header: "Full name", dataKey: "name" },
      ...summary.map((k) => ({
        header: k === "representing" ? "Representing" : fieldLabel(k),
        dataKey: k,
      })),
    ];
    autoTable(doc, {
      startY: cursor + 12,
      margin: { left: M, right: M, bottom: 18 },
      // Keep each contestant on one page: a split row would cut the photo.
      rowPageBreak: "avoid",
      columns,
      body: rows.map((r, i) => ({
        n: String(i + 1),
        photo: "",
        name: r.name,
        ...Object.fromEntries(summary.map((k) => [k, fieldText(r, k)])),
      })),
      styles: {
        font: "helvetica",
        fontSize: 8.5,
        textColor: INK,
        lineColor: LINE,
        lineWidth: 0.1,
        cellPadding: 2.2,
        valign: "middle",
        minCellHeight: withPhoto ? 13 : 8,
      },
      headStyles: {
        fillColor: GREEN,
        textColor: 255,
        fontStyle: "bold",
        minCellHeight: 8,
      },
      alternateRowStyles: { fillColor: ZEBRA },
      columnStyles: {
        n: { cellWidth: 8, halign: "center", textColor: MUTED },
        photo: { cellWidth: 14 },
        name: { fontStyle: "bold" },
        representing: { textColor: ORANGE_TEXT, fontStyle: "bold" },
        age: { cellWidth: 11, halign: "center" },
        total: {
          cellWidth: 15,
          halign: "right",
          fontStyle: "bold",
          textColor: GREEN,
        },
      },
      didDrawCell: (data) => {
        if (data.section !== "body" || data.column.dataKey !== "photo") return;
        const row = rows[Number((data.row.raw as { n: string }).n) - 1];
        if (!row || data.cell.height < 11) return;
        const img = photoOf(row.id);
        const s = 10;
        const x = data.cell.x + (data.cell.width - s) / 2;
        const y = data.cell.y + (data.cell.height - s) / 2;
        if (img) doc.addImage(img, "JPEG", x, y, s, s);
        else {
          doc.setFillColor(...GREEN_SOFT);
          doc.roundedRect(x, y, s, s, 1.5, 1.5, "F");
        }
      },
    });
    cursor = lastTableY() + 10;
  }

  // ── Profile cards, flowing down the page
  if (has("profiles")) {
    const shown = fields.filter((k) => k !== "photo" && k !== "representing");
    // Short facts sit beside the photo in two columns; written answers run
    // full width underneath.
    const facts = shown.filter((k) => !LONG_FIELDS.includes(k));
    const long = shown.filter((k) => LONG_FIELDS.includes(k));
    const ps = 52; // photo size
    const gap = 7;
    const LINE_H = 4.3;
    const TOP = 22; // where a new page's content starts
    const w = W - M * 2;
    const dw = w - (withPhoto ? 8 + ps + 10 : 10) - 8;
    const colW = dw / 2;
    const wrap = (value: string, width: number): string[] => {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      return doc.splitTextToSize(value, width);
    };
    // First card goes on page 1 when there's no summary; else a fresh page.
    let y = has("summary") ? BOTTOM : cursor;
    if (!has("summary")) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.setTextColor(...INK);
      doc.text("Contestant profiles", M, y + 8);
      y += 14;
    }

    rows.forEach((r, i) => {
      const x = M;
      const cells = facts.map((key) => ({
        key,
        lines: wrap(
          key === "age" && r.age != null ? `${r.age} years` : fieldText(r, key),
          colW - 3,
        ),
      }));
      // Each pair of facts is as tall as its longer value.
      const rowHeights: number[] = [];
      cells.forEach((c, k) => {
        const n = Math.floor(k / 2);
        rowHeights[n] = Math.max(
          rowHeights[n] ?? 0,
          11 + (c.lines.length - 1) * LINE_H,
        );
      });
      const factsH = rowHeights.reduce((sum, h) => sum + h, 0);
      const answers = long.map((key) => ({
        key,
        lines: wrap(fieldText(r, key), w - 18),
      }));
      const detailsH = 23 + (on("representing") ? 10 : 0) + factsH;
      const topH = Math.max(withPhoto ? ps + 16 : 0, detailsH);
      const answersH = answers.reduce(
        (sum, a) => sum + 8 + a.lines.length * LINE_H,
        0,
      );
      const cardH = topH + (answers.length ? answersH + 4 : 0);

      // Keep a card on one page when it can fit on one; a longer one starts
      // where its top part fits and carries on overleaf.
      if (cardH <= BOTTOM - TOP ? y + cardH > BOTTOM : y + topH + 14 > BOTTOM)
        y = newPage("Contestant profiles");

      let segmentTop = y;
      // Borders are drawn once a page's part of the card is complete.
      const frame = (bottom: number) => {
        doc.setDrawColor(...LINE);
        doc.roundedRect(x, segmentTop, w, bottom - segmentTop, 3, 3, "S");
        doc.setFillColor(...ORANGE);
        doc.rect(x, segmentTop + 6, 1.4, bottom - segmentTop - 12, "F");
      };

      let dx = x + 10;
      if (withPhoto) {
        const img = photoOf(r.id);
        if (img) doc.addImage(img, "JPEG", x + 8, y + 8, ps, ps);
        else {
          doc.setFillColor(...GREEN_SOFT);
          doc.roundedRect(x + 8, y + 8, ps, ps, 3, 3, "F");
          doc.setTextColor(...GREEN);
          doc.setFontSize(22);
          doc.text(r.name.slice(0, 1), x + 8 + ps / 2, y + 8 + ps / 2 + 3, {
            align: "center",
          });
        }
        dx = x + 8 + ps + 10;
      }
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(...MUTED);
      doc.text(`#${i + 1}`, x + w - 8, y + 9, { align: "right" });

      doc.setFont("helvetica", "bold");
      doc.setFontSize(14);
      doc.setTextColor(...GREEN);
      doc.text(doc.splitTextToSize(r.name, dw - 10)[0], dx, y + 14);

      let fy = y + 20;
      if (on("representing")) {
        const pill = `Representing ${r.representingLga}`;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8.5);
        const pw = doc.getTextWidth(pill) + 8;
        doc.setFillColor(...ORANGE_SOFT);
        doc.roundedRect(dx, fy - 2, pw, 6.5, 3.2, 3.2, "F");
        doc.setTextColor(...ORANGE_TEXT);
        doc.text(pill, dx + 4, fy + 2.4);
        if (r.representingLga !== r.lga) {
          doc.setFont("helvetica", "italic");
          doc.setFontSize(7.5);
          doc.setTextColor(...MUTED);
          doc.text(`Changed from ${r.lga}`, dx + pw + 3, fy + 2.4);
        }
        fy += 10;
      }

      let cy = fy + 3;
      cells.forEach(({ key, lines }, k) => {
        const cx = dx + (k % 2) * colW;
        const strong = key === "total";
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7);
        doc.setTextColor(...MUTED);
        doc.text(fieldLabel(key).toUpperCase(), cx, cy);
        doc.setFont("helvetica", strong ? "bold" : "normal");
        doc.setFontSize(9.5);
        doc.setTextColor(...(strong ? GREEN : INK));
        lines.forEach((line, n) => doc.text(line, cx, cy + 4.6 + n * LINE_H));
        if (k % 2 === 1) cy += rowHeights[Math.floor(k / 2)]!;
      });

      let ay = y + topH;
      // Moves to a new page when the next `needed` mm won't fit.
      const ensure = (needed: number) => {
        if (ay + needed <= BOTTOM - 3) return;
        frame(ay + 3);
        segmentTop = newPage("Contestant profiles");
        ay = segmentTop + 8;
      };
      answers.forEach(({ key, lines }) => {
        ensure(5 + LINE_H);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7);
        doc.setTextColor(...MUTED);
        doc.text(fieldLabel(key).toUpperCase(), x + 10, ay);
        ay += 4.6;
        lines.forEach((line) => {
          ensure(LINE_H);
          doc.setFont("helvetica", "normal");
          doc.setFontSize(9.5);
          doc.setTextColor(...INK);
          doc.text(line, x + 10, ay);
          ay += LINE_H;
        });
        ay += 3.4;
      });

      const bottom = answers.length ? ay + 1 : y + topH;
      frame(bottom);
      y = bottom + gap;
    });
    cursor = y;
  }

  // ── LGA coverage
  if (has("coverage")) {
    let startY = cursor + 4;
    if (has("profiles") || has("summary")) startY = newPage("LGA coverage");
    else {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.setTextColor(...INK);
      doc.text("LGA coverage", M, startY + 4);
      startY += 8;
    }
    const lgas = [...new Set([...cov.byLga.keys(), ...cov.missing])].sort();
    const tones = lgas.map((l) => cov.byLga.get(l)?.length ?? 0);
    autoTable(doc, {
      startY,
      margin: { left: M, right: M, bottom: 18 },
      head: [["LGA", "Count", "Represented by"]],
      body: lgas.map((l) => {
        const who = cov.byLga.get(l) ?? [];
        return [
          l,
          String(who.length),
          who.map((w) => w.name).join(", ") || "Not represented",
        ];
      }),
      styles: {
        font: "helvetica",
        fontSize: 8.5,
        textColor: INK,
        lineColor: LINE,
        lineWidth: 0.1,
        cellPadding: 2,
      },
      headStyles: { fillColor: GREEN, textColor: 255, fontStyle: "bold" },
      columnStyles: {
        0: { cellWidth: 42, fontStyle: "bold" },
        1: { cellWidth: 16, halign: "center" },
      },
      didParseCell: (data) => {
        if (data.section !== "body") return;
        const n = tones[data.row.index] ?? 0;
        data.cell.styles.fillColor =
          n === 0 ? [253, 236, 236] : n > 1 ? [255, 247, 224] : GREEN_SOFT;
      },
    });
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(
      "Green: one contestant · Amber: shared · Red: not represented",
      M,
      Math.min(lastTableY() + 6, BOTTOM),
    );
  }

  // ── Footer on every page
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...LINE);
    doc.line(M, H - 12, W - M, H - 12);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text("Mbopo Akwa Ibom · Confidential", M, H - 7);
    doc.text(`Page ${p} of ${pages}`, W - M, H - 7, { align: "right" });
  }

  doc.save(`${fileStem(title)}.pdf`);
  return { missingPhotos: photos?.failed ?? 0 };
}
