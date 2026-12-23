import { format } from "date-fns";
import akwaIbomLogo from "@/assets/akwa-ibom-logo-main.png";
import { loadAsset, loadPhoto } from "@/features/compilation/model";
import {
  buildReport,
  fileStem,
  WINDOW_STATUS,
  type FieldKey,
  type SectionKey,
  type VotingReportData,
} from "./model";

type RGB = [number, number, number];
const GREEN: RGB = [0, 57, 34];
const GREEN_SOFT: RGB = [234, 244, 239];
const ORANGE: RGB = [254, 98, 1];
const INK: RGB = [17, 25, 40];
const MUTED: RGB = [107, 114, 128];
const LINE: RGB = [229, 231, 235];
const ZEBRA: RGB = [247, 250, 248];

// Candidates with a photo that couldn't be loaded are counted as missing.
async function loadResultPhotos(items: { id: string; url: string | null }[]) {
  const entries = await Promise.all(
    items.map(async (i) => [i.id, await loadPhoto(i.url, 160)] as const),
  );
  const map = new Map(entries);
  return {
    map,
    failed: items.filter((i) => i.url && !map.get(i.id)).length,
  };
}

export async function downloadVotingReportPdf(
  title: string,
  data: VotingReportData,
  fields: FieldKey[],
  sections: SectionKey[],
): Promise<{ missingPhotos: number }> {
  const on = (k: FieldKey) => fields.includes(k);
  const has = (k: SectionKey) => sections.includes(k);
  const { results, days, log, leaders } = buildReport(data);
  const withPhoto = has("results") && on("photo");

  const [{ jsPDF }, { default: autoTable }, photos, logo] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
    withPhoto
      ? loadResultPhotos(results.map((r) => ({ id: r.id, url: r.photo })))
      : Promise.resolve(null),
    loadAsset(akwaIbomLogo),
  ]);

  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 14;
  const BOTTOM = H - 18;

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
  doc.text(
    `Generated ${format(new Date(data.generatedAt), "d MMMM yyyy, h:mm a")}`,
    tx,
    29,
  );

  let cursor = 46;
  const lastY = () =>
    (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable
      .finalY;
  const heading = (text: string) => {
    if (cursor + 30 > BOTTOM) {
      doc.addPage();
      doc.setFillColor(...GREEN);
      doc.rect(0, 0, W, 4, "F");
      cursor = 18;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(...INK);
    doc.text(text, M, cursor);
    cursor += 4;
  };
  const tableStyle = {
    font: "helvetica",
    fontSize: 8.5,
    textColor: INK,
    lineColor: LINE,
    lineWidth: 0.1,
    cellPadding: 2.2,
    valign: "middle" as const,
  };
  const head = {
    fillColor: GREEN,
    textColor: 255,
    fontStyle: "bold" as const,
  };

  // ── Summary: stat tiles
  if (has("summary")) {
    heading("Summary");
    const tiles: [string, string][] = [
      ["TOTAL VOTES", data.totalVotes.toLocaleString("en-NG")],
      ["CANDIDATES", String(data.candidates.length)],
      ["STATUS", WINDOW_STATUS[data.status]],
    ];
    if (on("leader")) {
      const names = leaders.map((l) => l.name);
      tiles.push([
        leaders.length > 1 ? "LEADING (TIED)" : "LEADING",
        !leaders.length
          ? "No votes yet"
          : names.length > 2
            ? `${names.length} candidates tied`
            : names.join(", "),
      ]);
    }
    const gap = 4;
    const tw = (W - M * 2 - gap * (tiles.length - 1)) / tiles.length;
    tiles.forEach(([label, value], i) => {
      const x = M + i * (tw + gap);
      doc.setFillColor(...GREEN_SOFT);
      doc.roundedRect(x, cursor + 2, tw, 22, 2.5, 2.5, "F");
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7);
      doc.setTextColor(...MUTED);
      doc.text(label, x + 4, cursor + 9);
      doc.setFont("helvetica", "bold");
      const big = i === 0;
      doc.setFontSize(big ? 17 : 10.5);
      doc.setTextColor(...GREEN);
      const lines = doc.splitTextToSize(value, tw - 8) as string[];
      doc.text(lines.slice(0, 2), x + 4, cursor + (big ? 18.5 : 15.5));
    });
    cursor += 28;
    if (on("window")) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(...MUTED);
      const when = (iso: string | null) =>
        iso ? format(new Date(iso), "d MMM yyyy, h:mm a") : "—";
      doc.text(
        `Voting window: opens ${when(data.opensAt)} · closes ${data.closesAt ? when(data.closesAt) : "when closed by an admin"}`,
        M,
        cursor + 2,
      );
      cursor += 6;
    }
    cursor += 6;
  }

  // ── Results by candidate
  if (has("results")) {
    heading("Results by candidate");
    const cols = [
      { header: "Rank", dataKey: "rank" },
      ...(withPhoto ? [{ header: "", dataKey: "photo" }] : []),
      { header: "Candidate", dataKey: "name" },
      ...(on("reference") ? [{ header: "Reference", dataKey: "ref" }] : []),
      ...(on("lga") ? [{ header: "Representing", dataKey: "lga" }] : []),
      { header: "Votes", dataKey: "votes" },
      ...(on("share") ? [{ header: "Share", dataKey: "share" }] : []),
    ];
    autoTable(doc, {
      startY: cursor + 2,
      margin: { left: M, right: M, bottom: 18 },
      rowPageBreak: "avoid",
      columns: cols,
      body: results.map((r) => ({
        rank: String(r.rank),
        photo: "",
        name: r.name,
        ref: r.referenceCode,
        lga: r.lga,
        votes: r.votes.toLocaleString("en-NG"),
        share: r.share,
      })),
      styles: {
        ...tableStyle,
        minCellHeight: withPhoto ? 13 : 8,
      },
      headStyles: { ...head, minCellHeight: 8 },
      alternateRowStyles: { fillColor: ZEBRA },
      columnStyles: {
        rank: { cellWidth: 12, halign: "center", textColor: MUTED },
        photo: { cellWidth: 14 },
        name: { fontStyle: "bold" },
        votes: {
          cellWidth: 20,
          halign: "right",
          fontStyle: "bold",
          textColor: GREEN,
        },
        share: { cellWidth: 18, halign: "right" },
      },
      didDrawCell: (d) => {
        if (d.section !== "body" || d.column.dataKey !== "photo") return;
        const row = results[d.row.index];
        if (!row || d.cell.height < 11) return;
        const img = photos?.map.get(row.id) ?? null;
        const s = 10;
        const x = d.cell.x + (d.cell.width - s) / 2;
        const y = d.cell.y + (d.cell.height - s) / 2;
        if (img) doc.addImage(img, "JPEG", x, y, s, s);
        else {
          doc.setFillColor(...GREEN_SOFT);
          doc.roundedRect(x, y, s, s, 1.5, 1.5, "F");
        }
      },
    });
    cursor = lastY() + 10;
  }

  // ── Votes over time
  if (has("timeline")) {
    heading("Votes over time");
    autoTable(doc, {
      startY: cursor + 2,
      margin: { left: M, right: M, bottom: 18 },
      head: [["Day", "Votes", ...(on("cumulative") ? ["Running total"] : [])]],
      body: days.length
        ? days.map((d) => [
            d.day,
            d.votes.toLocaleString("en-NG"),
            ...(on("cumulative") ? [d.cumulative.toLocaleString("en-NG")] : []),
          ])
        : [["No votes yet", "", ""]],
      styles: tableStyle,
      headStyles: head,
      alternateRowStyles: { fillColor: ZEBRA },
      columnStyles: {
        1: { halign: "right", fontStyle: "bold", textColor: GREEN },
        2: { halign: "right" },
      },
    });
    cursor = lastY() + 10;
  }

  // ── Vote log
  if (has("log")) {
    heading("Vote log");
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(
      "Voters are anonymous: the system keeps no emails or phone numbers, only the time of each vote and who it was for.",
      M,
      cursor + 4,
    );
    const logCols = [
      { header: "#", dataKey: "n" },
      ...(on("date") ? [{ header: "Date", dataKey: "date" }] : []),
      ...(on("time") ? [{ header: "Time", dataKey: "time" }] : []),
      ...(on("voted-for")
        ? [{ header: "Voted for", dataKey: "candidate" }]
        : []),
    ];
    autoTable(doc, {
      startY: cursor + 7,
      margin: { left: M, right: M, bottom: 18 },
      columns: logCols,
      body: log.length
        ? (log as unknown as Record<string, string | number>[])
        : [{ n: "", date: "No votes yet" }],
      styles: { ...tableStyle, fontSize: 8, cellPadding: 1.6 },
      headStyles: head,
      alternateRowStyles: { fillColor: ZEBRA },
      columnStyles: { n: { cellWidth: 14, textColor: MUTED } },
    });
    if (data.logTruncated) {
      doc.setFont("helvetica", "italic");
      doc.setFontSize(8);
      doc.setTextColor(...MUTED);
      doc.text(
        `Only the first ${log.length.toLocaleString("en-NG")} votes are listed. Totals above include every vote.`,
        M,
        Math.min(lastY() + 6, BOTTOM),
      );
    }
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
