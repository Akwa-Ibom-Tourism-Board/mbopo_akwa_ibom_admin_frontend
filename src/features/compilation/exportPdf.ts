import { format } from "date-fns";
import akwaIbomLogo from "@/assets/akwa-ibom-logo-main.png";
import {
  coverage,
  fileStem,
  fmt,
  loadAsset,
  loadPhotos,
  type CompiledRow,
} from "./model";

// Brand palette, softened for print.
const GREEN: [number, number, number] = [0, 57, 34];
const GREEN_SOFT: [number, number, number] = [234, 244, 239];
const ORANGE: [number, number, number] = [254, 98, 1];
const ORANGE_SOFT: [number, number, number] = [255, 241, 230];
const ORANGE_TEXT: [number, number, number] = [203, 78, 1];
const INK: [number, number, number] = [17, 25, 40];
const MUTED: [number, number, number] = [107, 114, 128];
const LINE: [number, number, number] = [229, 231, 235];
const ZEBRA: [number, number, number] = [247, 250, 248];

export async function downloadPdf(title: string, rows: CompiledRow[]) {
  const [{ jsPDF }, { default: autoTable }, photos, logo] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
    loadPhotos(rows, 320),
    loadAsset(akwaIbomLogo),
  ]);

  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 14;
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
  doc.text(doc.splitTextToSize(title, W - tx - M), tx, 17);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(...MUTED);
  doc.text(
    `Compiled ${format(new Date(), "d MMMM yyyy")}  ·  ${rows.length} contestant${rows.length === 1 ? "" : "s"}  ·  ${cov.covered} of ${cov.totalLgas} LGAs represented`,
    tx,
    29,
  );

  // ── Summary table
  doc.setTextColor(...INK);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("Summary", M, 50);

  autoTable(doc, {
    startY: 54,
    margin: { left: M, right: M, bottom: 18 },
    // Keep each contestant on one page: a split row would cut the photo.
    rowPageBreak: "avoid",
    head: [
      [
        "#",
        "",
        "Full name",
        "Reference",
        "Representing",
        "LGA of origin",
        "Age",
        "Total",
      ],
    ],
    body: rows.map((r, i) => [
      String(i + 1),
      "",
      r.name,
      r.referenceCode,
      r.representingLga,
      r.lga,
      r.age == null ? "—" : String(r.age),
      fmt(r.total),
    ]),
    styles: {
      font: "helvetica",
      fontSize: 8.5,
      textColor: INK,
      lineColor: LINE,
      lineWidth: 0.1,
      cellPadding: 2.2,
      valign: "middle",
      minCellHeight: 13,
    },
    headStyles: {
      fillColor: GREEN,
      textColor: 255,
      fontStyle: "bold",
      minCellHeight: 8,
    },
    alternateRowStyles: { fillColor: ZEBRA },
    columnStyles: {
      0: { cellWidth: 8, halign: "center", textColor: MUTED },
      1: { cellWidth: 14 },
      2: { fontStyle: "bold" },
      4: { textColor: ORANGE_TEXT, fontStyle: "bold" },
      6: { cellWidth: 11, halign: "center" },
      7: {
        cellWidth: 15,
        halign: "right",
        fontStyle: "bold",
        textColor: GREEN,
      },
    },
    didDrawCell: (data) => {
      if (data.section !== "body" || data.column.index !== 1) return;
      // Column 0 holds the 1-based position, so this survives page splits.
      const row = rows[Number((data.row.raw as string[])[0]) - 1];
      if (!row || data.cell.height < 11) return;
      const img = photos.get(row.id);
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

  // ── Profile cards, three per page
  const cardH = 78;
  const gap = 8;
  rows.forEach((r, i) => {
    if (i % 3 === 0) {
      doc.addPage();
      doc.setFillColor(...GREEN);
      doc.rect(0, 0, W, 4, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.setTextColor(...GREEN);
      doc.text("Contestant profiles", M, 15);
    }
    const y = 22 + (i % 3) * (cardH + gap);
    const x = M;
    const w = W - M * 2;

    doc.setDrawColor(...LINE);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(x, y, w, cardH, 3, 3, "FD");
    doc.setFillColor(...ORANGE);
    doc.rect(x, y + 6, 1.4, cardH - 12, "F");

    // Photo
    const ps = 52;
    const img = photos.get(r.id);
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
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(`#${i + 1}`, x + 8, y + cardH - 8);

    // Details
    const dx = x + 8 + ps + 10;
    const dw = x + w - dx - 8;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(...GREEN);
    doc.text(doc.splitTextToSize(r.name, dw)[0], dx, y + 14);

    // Representing pill
    const pill = `Representing ${r.representingLga}`;
    doc.setFontSize(8.5);
    const pw = doc.getTextWidth(pill) + 8;
    doc.setFillColor(...ORANGE_SOFT);
    doc.roundedRect(dx, y + 18, pw, 6.5, 3.2, 3.2, "F");
    doc.setTextColor(...ORANGE_TEXT);
    doc.text(pill, dx + 4, y + 22.4);
    if (r.representingLga !== r.lga) {
      doc.setFont("helvetica", "italic");
      doc.setFontSize(7.5);
      doc.setTextColor(...MUTED);
      doc.text("Changed from LGA of origin", dx + pw + 3, y + 22.4);
    }

    const facts: [string, string][] = [
      ["Reference", r.referenceCode],
      ["LGA of origin", r.lga],
      ["Date of birth", r.dateOfBirth],
      ["Age", r.age == null ? "—" : `${r.age} years`],
      ["Email", r.email],
      ["Phone", r.phone],
      ["Total score", fmt(r.total)],
      ["Average · judges", `${fmt(r.average)} · ${r.judges}`],
    ];
    const colW = dw / 2;
    facts.forEach(([label, value], k) => {
      const fx = dx + (k % 2) * colW;
      const fy = y + 33 + Math.floor(k / 2) * 11;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7);
      doc.setTextColor(...MUTED);
      doc.text(label.toUpperCase(), fx, fy);
      doc.setFont("helvetica", label === "Total score" ? "bold" : "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(...(label === "Total score" ? GREEN : INK));
      doc.text(doc.splitTextToSize(value, colW - 3)[0], fx, fy + 4.6);
    });
  });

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
}
