import { useMemo, useState } from "react";
import styled from "styled-components";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  EyeOff,
  FileSpreadsheet,
  FileText,
  Search,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  Button,
  Checkbox,
  Combobox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Spinner,
} from "@/shared/ui";
import { Badge } from "@/shared/components";
import { usePersistedState } from "@/shared/hooks/usePersistedState";
import { AKWA_IBOM_LGAS } from "@/lib/constants";
import { friendlyMessage } from "@/lib/http";
import { useSetRepresentingLga } from "@/features/candidates/api/hooks";
import type { Participant } from "@/features/stages/utils/participants";
import {
  ALL_FIELDS,
  ALL_SECTIONS,
  FIELDS,
  SECTIONS,
  type SectionKey,
  coverage,
  fieldLabel,
  fieldText,
  LONG_FIELDS,
  type FieldKey,
  fmt,
  toRow,
  type CompiledRow,
  type ScoreSummary,
} from "./model";

const Wide = styled(DialogContent)`
  max-width: 1040px;
  width: 94vw;
  max-height: 90vh;

  @media (max-width: 640px) {
    width: 100vw;
    max-width: 100vw;
    height: 100dvh;
    max-height: 100dvh;
    border-radius: 0;
    padding: 1rem;
  }
`;

const SearchBox = styled.div`
  position: relative;
  svg {
    position: absolute;
    left: 10px;
    top: 50%;
    transform: translateY(-50%);
    color: ${({ theme }) => theme.colors.muted.foreground};
  }
  input {
    padding-left: 34px;
  }
`;

const Toolbar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  justify-content: space-between;
  font-size: 0.8125rem;
  color: ${({ theme }) => theme.colors.muted.foreground};
`;

const PickList = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  max-height: min(48vh, 460px);
  overflow-y: auto;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.lg};

  li + li {
    border-top: 1px solid ${({ theme }) => theme.colors.border};
  }
  label {
    display: grid;
    grid-template-columns: auto 40px minmax(0, 1fr) auto;
    align-items: center;
    gap: 12px;
    padding: 10px 12px;
    cursor: pointer;
  }
  label:hover {
    background: ${({ theme }) => theme.colors.muted.DEFAULT};
  }
  small {
    display: block;
    color: ${({ theme }) => theme.colors.muted.foreground};
  }
`;

const Thumb = styled.span<{ $size?: number }>`
  width: ${({ $size = 40 }) => $size}px;
  height: ${({ $size = 40 }) => $size}px;
  border-radius: ${({ theme }) => theme.radii.lg};
  overflow: hidden;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  background: ${({ theme }) => theme.alpha(theme.colors.primary.DEFAULT, 0.1)};
  color: ${({ theme }) => theme.colors.primary.DEFAULT};
  font-weight: 700;
  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
`;

const Chips = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  max-height: 88px;
  overflow-y: auto;

  button {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    border: 0;
    border-radius: 999px;
    padding: 4px 10px;
    font-size: 0.75rem;
    cursor: pointer;
    background: ${({ theme }) => theme.alpha(theme.colors.primary.DEFAULT, 0.1)};
    color: ${({ theme }) => theme.colors.primary.DEFAULT};
  }
`;

const Coverage = styled.div<{ $pct: number }>`
  display: grid;
  gap: 6px;
  padding: 12px 14px;
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ theme }) => theme.colors.muted.DEFAULT};
  font-size: 0.8125rem;

  .bar {
    height: 6px;
    border-radius: 999px;
    background: ${({ theme }) => theme.colors.border};
    overflow: hidden;
  }
  .bar::after {
    content: "";
    display: block;
    height: 100%;
    width: ${({ $pct }) => $pct}%;
    background: ${({ theme }) => theme.colors.primary.DEFAULT};
  }
  p {
    margin: 0;
    color: ${({ theme }) => theme.colors.muted.foreground};
  }
`;

const Fields = styled.div`
  display: grid;
  gap: 8px;
  padding: 12px 14px;
  border: 1px dashed ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.lg};
  font-size: 0.8125rem;

  > span:first-child {
    font-weight: 600;
  }
  small {
    font-weight: 400;
    color: ${({ theme }) => theme.colors.muted.foreground};
  }
  > div {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  > span:last-child {
    display: flex;
    gap: 4px;
  }
  button[aria-pressed] {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    border-radius: 999px;
    padding: 5px 11px;
    font-size: 0.75rem;
    cursor: pointer;
    transition:
      background 0.15s,
      color 0.15s,
      border-color 0.15s;
    border: 1px solid ${({ theme }) => theme.colors.border};
    background: transparent;
    color: ${({ theme }) => theme.colors.muted.foreground};
    text-decoration: line-through;
  }
  button[aria-pressed="true"] {
    border-color: transparent;
    background: ${({ theme }) => theme.alpha(theme.colors.primary.DEFAULT, 0.1)};
    color: ${({ theme }) => theme.colors.primary.DEFAULT};
    text-decoration: none;
  }
  button[aria-pressed]:disabled {
    cursor: default;
  }
`;

const Cards = styled.ol`
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 12px;
`;

const Card = styled.li<{ $photo: boolean }>`
  display: grid;
  grid-template-columns: ${({ $photo }) =>
    $photo ? "132px minmax(0, 1fr)" : "minmax(0, 1fr)"};
  gap: 18px;
  padding: 16px;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-left: 4px solid ${({ theme }) => theme.colors.secondary.DEFAULT};
  border-radius: ${({ theme }) => theme.radii.xl};

  h3 {
    margin: 0 0 8px;
    font-size: 1.0625rem;
  }
  dl {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
    gap: 10px 16px;
    margin: 12px 0 0;
  }
  dt {
    font-size: 0.6875rem;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: ${({ theme }) => theme.colors.muted.foreground};
  }
  dd {
    margin: 2px 0 0;
    font-size: 0.875rem;
    overflow-wrap: anywhere;
  }

  @media (max-width: 560px) {
    grid-template-columns: 1fr;
    justify-items: start;
  }
`;

const Rep = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  > span:first-child {
    min-width: 200px;
    flex: 1 1 220px;
    max-width: 320px;
  }
`;

type Sort = "order" | "score" | "name" | "lga";

export function CompileProfilesDialog({
  open,
  onOpenChange,
  rows,
  scores,
  stageTitle,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rows: Participant[];
  scores: Record<string, ScoreSummary> | undefined;
  stageTitle: string;
}) {
  const [step, setStep] = useState<"pick" | "preview">("pick");
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [sort, setSort] = useState<Sort>("score");
  const [title, setTitle] = useState(`${stageTitle} — Contestant profiles`);
  const [busy, setBusy] = useState<"pdf" | "xlsx" | null>(null);
  const save = useSetRepresentingLga();
  const [fields, setFields] = usePersistedState<FieldKey[]>(
    "compile-fields-v2",
    ALL_FIELDS,
  );
  // Keep the canonical order whatever order they were toggled in.
  const toggleField = (k: FieldKey) =>
    setFields((f) =>
      ALL_FIELDS.filter((x) => (x === k ? !f.includes(k) : f.includes(x))),
    );
  const [sections, setSections] = usePersistedState<SectionKey[]>(
    "compile-sections",
    ALL_SECTIONS,
  );
  const toggleSection = (k: SectionKey) =>
    setSections((cur) =>
      ALL_SECTIONS.filter((x) =>
        x === k ? !cur.includes(k) : cur.includes(x),
      ),
    );
  const on = (k: FieldKey) => fields.includes(k);
  const facts = fields.filter((k) => k !== "photo" && k !== "representing");

  const byId = useMemo(
    () => new Map(rows.map((r) => [r.candidate.id, r.candidate])),
    [rows],
  );
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = [...rows].sort(
      (a, b) =>
        (scores?.[b.candidate.id]?.total ?? -1) -
        (scores?.[a.candidate.id]?.total ?? -1),
    );
    return q
      ? list.filter((r) =>
          [r.candidate.name, r.candidate.referenceCode, r.candidate.lga]
            .filter(Boolean)
            .some((v) => v!.toLowerCase().includes(q)),
        )
      : list;
  }, [rows, query, scores]);
  const advanced = rows.filter((r) => r.outcome === "advanced");

  const compiled: CompiledRow[] = useMemo(() => {
    const list = picked
      .map((id) => byId.get(id))
      .filter((c): c is NonNullable<typeof c> => !!c)
      .map((c) => {
        const row = toRow(c, scores?.[c.id]);
        return overrides[c.id]
          ? { ...row, representingLga: overrides[c.id]! }
          : row;
      });
    if (sort === "score")
      list.sort((a, b) => (b.total ?? -1) - (a.total ?? -1));
    if (sort === "name") list.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "lga")
      list.sort((a, b) => a.representingLga.localeCompare(b.representingLga));
    return list;
  }, [picked, byId, scores, overrides, sort]);
  const cov = coverage(compiled);

  const toggle = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const changeLga = (row: CompiledRow, lga: string) => {
    if (!lga || lga === row.representingLga) return;
    const before = row.representingLga;
    setOverrides((o) => ({ ...o, [row.id]: lga }));
    save.mutate([{ id: row.id, lga }], {
      onSuccess: () => toast.success(`${row.name} now represents ${lga}`),
      onError: (e) => {
        setOverrides((o) => ({ ...o, [row.id]: before }));
        toast.error(friendlyMessage(e, "Couldn't save the change."));
      },
    });
  };

  const download = async (kind: "pdf" | "xlsx") => {
    setBusy(kind);
    try {
      const result =
        kind === "pdf"
          ? await (
              await import("./exportPdf")
            ).downloadPdf(title, compiled, fields, sections)
          : await (
              await import("./exportExcel")
            ).downloadExcel(title, compiled, fields, sections);
      toast.success(
        kind === "pdf" ? "PDF downloaded" : "Excel sheet downloaded",
      );
      if (result.missingPhotos > 0)
        toast.warning(
          `${result.missingPhotos} photo${result.missingPhotos === 1 ? "" : "s"} couldn't be loaded and ${result.missingPhotos === 1 ? "was" : "were"} left out. Check your connection and try again.`,
        );
    } catch (e) {
      console.error(e);
      toast.error("Couldn't build the file. Please try again.");
    } finally {
      setBusy(null);
    }
  };

  const close = (o: boolean) => {
    if (busy) return;
    onOpenChange(o);
    if (!o) setStep("pick");
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <Wide>
        {step === "pick" ? (
          <>
            <DialogHeader>
              <DialogTitle>Compile contestant profiles</DialogTitle>
              <DialogDescription>
                Choose the contestants to include. You'll review their details
                and representing LGAs next.
              </DialogDescription>
            </DialogHeader>
            <SearchBox>
              <Search size={16} />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by name, reference or LGA"
              />
            </SearchBox>
            <Toolbar>
              <span>
                <strong>{picked.length}</strong> selected
              </span>
              <span style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {advanced.length > 0 && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setPicked((p) => [
                        ...p,
                        ...advanced
                          .map((r) => r.candidate.id)
                          .filter((id) => !p.includes(id)),
                      ])
                    }
                  >
                    <Users size={14} /> Add everyone going through (
                    {advanced.length})
                  </Button>
                )}
                {picked.length > 0 && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setPicked([])}
                  >
                    Clear
                  </Button>
                )}
              </span>
            </Toolbar>
            {picked.length > 0 && (
              <Chips aria-label="Selected contestants">
                {picked.map((id) => (
                  <button key={id} type="button" onClick={() => toggle(id)}>
                    {byId.get(id)?.name} <X size={12} />
                  </button>
                ))}
              </Chips>
            )}
            <PickList>
              {visible.map(({ candidate: c }) => (
                <li key={c.id}>
                  <label>
                    <Checkbox
                      checked={picked.includes(c.id)}
                      onCheckedChange={() => toggle(c.id)}
                    />
                    <Thumb>
                      {c.photo ? (
                        <img src={c.photo} alt="" />
                      ) : (
                        c.name.slice(0, 1)
                      )}
                    </Thumb>
                    <span style={{ minWidth: 0 }}>
                      <strong>{c.name}</strong>
                      <small>
                        {[c.referenceCode, c.lga].filter(Boolean).join(" · ")}
                      </small>
                    </span>
                    <strong>{fmt(scores?.[c.id]?.total ?? null)}</strong>
                  </label>
                </li>
              ))}
              {visible.length === 0 && (
                <li style={{ padding: 16, textAlign: "center" }}>
                  No matches.
                </li>
              )}
            </PickList>
            <DialogFooter>
              <Button variant="outline" onClick={() => close(false)}>
                Cancel
              </Button>
              <Button
                disabled={picked.length === 0}
                onClick={() => setStep("preview")}
              >
                Next <ArrowRight size={16} />
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Preview · {compiled.length} contestants</DialogTitle>
              <DialogDescription>
                Check the details and set the LGA each contestant represents.
                Changes are saved right away.
              </DialogDescription>
            </DialogHeader>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              aria-label="Document title"
            />
            {on("representing") && (
              <Coverage $pct={(cov.covered / cov.totalLgas) * 100}>
                <strong>
                  {cov.covered} of {cov.totalLgas} LGAs represented
                </strong>
                <div className="bar" />
                {cov.missing.length > 0 && (
                  <p>Not represented: {cov.missing.join(", ")}</p>
                )}
                {cov.shared.length > 0 && (
                  <p style={{ color: "#B45309" }}>
                    Shared:{" "}
                    {cov.shared
                      .map(([lga, list]) => `${lga} (${list.length})`)
                      .join(", ")}
                  </p>
                )}
              </Coverage>
            )}
            <Toolbar>
              <span>Sort by</span>
              <span style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                {(
                  [
                    ["score", "Score"],
                    ["name", "Name"],
                    ["lga", "Representing LGA"],
                    ["order", "Selection order"],
                  ] as const
                ).map(([k, label]) => (
                  <Button
                    key={k}
                    size="sm"
                    variant={sort === k ? "default" : "ghost"}
                    onClick={() => setSort(k)}
                  >
                    {label}
                  </Button>
                ))}
              </span>
            </Toolbar>
            <Fields aria-label="Sections to include">
              <span>
                Sections{" "}
                <small>
                  ({sections.length} of {ALL_SECTIONS.length} · pick at least
                  one)
                </small>
              </span>
              <div>
                {SECTIONS.map((sec) => {
                  const active = sections.includes(sec.key);
                  return (
                    <button
                      key={sec.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleSection(sec.key)}
                      title={sec.hint}
                    >
                      {active ? <Check size={12} /> : <EyeOff size={12} />}{" "}
                      {sec.label}
                    </button>
                  );
                })}
              </div>
              <span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setSections(ALL_SECTIONS)}
                >
                  All sections
                </Button>
              </span>
            </Fields>
            <Fields aria-label="Fields to include">
              <span>
                Include in download{" "}
                <small>
                  ({fields.length + 1} of {ALL_FIELDS.length + 1} fields)
                </small>
              </span>
              <div>
                <button type="button" aria-pressed disabled>
                  <Check size={12} /> Full name
                </button>
                {FIELDS.map((f) => {
                  const active = fields.includes(f.key);
                  return (
                    <button
                      key={f.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleField(f.key)}
                      title={active ? "Click to mute" : "Click to include"}
                    >
                      {active ? <Check size={12} /> : <EyeOff size={12} />}{" "}
                      {f.label}
                    </button>
                  );
                })}
              </div>
              <span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setFields(ALL_FIELDS)}
                >
                  Select all
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setFields([])}>
                  Name only
                </Button>
              </span>
            </Fields>
            <Cards>
              {compiled.map((r, i) => (
                <Card key={r.id} $photo={on("photo")}>
                  {on("photo") && (
                    <div>
                      <Thumb $size={132}>
                        {r.photo ? (
                          <img src={r.photo} alt={r.name} />
                        ) : (
                          <span style={{ fontSize: 40 }}>
                            {r.name.slice(0, 1)}
                          </span>
                        )}
                      </Thumb>
                    </div>
                  )}
                  <div style={{ minWidth: 0, width: "100%" }}>
                    <h3>
                      <span style={{ opacity: 0.5, fontWeight: 500 }}>
                        #{i + 1}{" "}
                      </span>
                      {r.name}
                    </h3>
                    {on("representing") && (
                      <Rep>
                        <span>
                          <Combobox
                            value={r.representingLga}
                            onValueChange={(v) => changeLga(r, v)}
                            options={AKWA_IBOM_LGAS}
                            placeholder="Representing LGA"
                            searchPlaceholder="Search LGAs"
                          />
                        </span>
                        {r.representingLga !== r.lga && (
                          <Badge $tone="secondary">Changed from {r.lga}</Badge>
                        )}
                        {(cov.byLga.get(r.representingLga)?.length ?? 0) >
                          1 && <Badge $tone="danger">Shared LGA</Badge>}
                      </Rep>
                    )}
                    {facts.length > 0 && (
                      <dl>
                        {facts.map((k) => (
                          <div
                            key={k}
                            style={
                              LONG_FIELDS.includes(k)
                                ? { gridColumn: "1 / -1" }
                                : undefined
                            }
                          >
                            <dt>{fieldLabel(k)}</dt>
                            <dd>
                              {k === "total" ? (
                                <strong>{fieldText(r, k)}</strong>
                              ) : (
                                fieldText(r, k)
                              )}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    )}
                  </div>
                </Card>
              ))}
            </Cards>
            <DialogFooter style={{ flexWrap: "wrap", gap: 8 }}>
              <Button
                variant="ghost"
                disabled={!!busy}
                onClick={() => setStep("pick")}
              >
                <ArrowLeft size={16} /> Back
              </Button>
              <Button
                variant="outline"
                disabled={!!busy || sections.length === 0}
                onClick={() => download("xlsx")}
                title={
                  sections.length ? undefined : "Choose at least one section"
                }
              >
                {busy === "xlsx" ? (
                  <Spinner size={14} />
                ) : (
                  <FileSpreadsheet size={16} />
                )}{" "}
                Excel
              </Button>
              <Button
                disabled={!!busy || sections.length === 0}
                onClick={() => download("pdf")}
                title={
                  sections.length ? undefined : "Choose at least one section"
                }
              >
                {busy === "pdf" ? (
                  <Spinner size={14} />
                ) : (
                  <FileText size={16} />
                )}{" "}
                PDF
              </Button>
            </DialogFooter>
          </>
        )}
      </Wide>
    </Dialog>
  );
}
