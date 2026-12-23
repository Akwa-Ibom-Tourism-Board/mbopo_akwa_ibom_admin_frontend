import { useState } from "react";
import styled from "styled-components";
import { useQuery } from "@tanstack/react-query";
import { Check, EyeOff, FileText } from "lucide-react";
import { toast } from "sonner";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Spinner,
} from "@/shared/ui";
import { usePersistedState } from "@/shared/hooks/usePersistedState";
import { formatNumber } from "@/lib/formatting";
import { getVotingReport } from "../api";
import {
  ALL_FIELDS,
  ALL_SECTIONS,
  FIELDS,
  SECTIONS,
  buildReport,
  type FieldKey,
  type SectionKey,
} from "../report/model";

const Group = styled.div`
  display: grid;
  gap: 8px;

  > span {
    font-size: 0.8125rem;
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
  button {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 5px 10px;
    border: 1px solid ${({ theme }) => theme.colors.border};
    border-radius: 999px;
    background: transparent;
    color: ${({ theme }) => theme.colors.muted.foreground};
    font-size: 0.8125rem;
    cursor: pointer;
    text-decoration: line-through;
  }
  button[aria-pressed="true"] {
    border-color: transparent;
    background: ${({ theme }) => theme.alpha(theme.colors.primary.DEFAULT, 0.1)};
    color: ${({ theme }) => theme.colors.primary.DEFAULT};
    text-decoration: none;
  }
  button:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
`;

const Body = styled.div`
  display: grid;
  gap: 16px;
`;

const Facts = styled.p`
  margin: 0;
  padding: 12px 14px;
  border-radius: ${({ theme }) => theme.radii.xl};
  background: ${({ theme }) => theme.alpha(theme.colors.primary.DEFAULT, 0.06)};
  font-size: 0.875rem;
`;

const Err = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.colors.destructive.DEFAULT};
  font-size: 0.875rem;
`;

export function VotingReportDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [title, setTitle] = useState("Voting report");
  const [busy, setBusy] = useState(false);
  const [sections, setSections] = usePersistedState<SectionKey[]>(
    "voting-report-sections",
    ALL_SECTIONS,
  );
  const [fields, setFields] = usePersistedState<FieldKey[]>(
    "voting-report-fields",
    ALL_FIELDS,
  );
  // Always the latest numbers when the dialog opens.
  const report = useQuery({
    queryKey: ["voting-content", "report"],
    queryFn: getVotingReport,
    enabled: open,
    staleTime: 0,
    gcTime: 0,
  });

  // Keep the canonical order whatever order they were toggled in.
  const toggleSection = (k: SectionKey) =>
    setSections((cur) =>
      ALL_SECTIONS.filter((x) =>
        x === k ? !cur.includes(k) : cur.includes(x),
      ),
    );
  const toggleField = (k: FieldKey) =>
    setFields((cur) =>
      ALL_FIELDS.filter((x) => (x === k ? !cur.includes(k) : cur.includes(x))),
    );

  const summary = report.data ? buildReport(report.data) : null;

  const download = async () => {
    if (!report.data) return;
    setBusy(true);
    try {
      const { downloadVotingReportPdf } = await import("../report/exportPdf");
      const result = await downloadVotingReportPdf(
        title,
        report.data,
        fields,
        sections,
      );
      toast.success("Voting report downloaded");
      if (result.missingPhotos > 0)
        toast.warning(
          `${result.missingPhotos} photo${result.missingPhotos === 1 ? "" : "s"} couldn't be loaded and left out.`,
        );
      onOpenChange(false);
    } catch (e) {
      console.error(e);
      toast.error("Couldn't build the report. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Compile voting report</DialogTitle>
          <DialogDescription>
            Choose what goes into the PDF. Voters are anonymous, so the report
            has no emails or phone numbers.
          </DialogDescription>
        </DialogHeader>
        <Body>
          {report.isLoading && <Spinner />}
          {report.isError && (
            <Err role="alert">Couldn't load the voting figures.</Err>
          )}
          {report.data && summary && (
            <Facts>
              <strong>{formatNumber(report.data.totalVotes)}</strong> votes for{" "}
              <strong>{report.data.candidates.length}</strong> candidates
              {summary.leaders.length > 0 &&
                ` · leading: ${summary.leaders.map((l) => l.name).join(", ")}`}
            </Facts>
          )}
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            aria-label="Document title"
          />
          <Group aria-label="Sections to include">
            <span>
              Sections{" "}
              <small>
                ({sections.length} of {ALL_SECTIONS.length} · pick at least one)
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
                    title={sec.hint}
                    onClick={() => toggleSection(sec.key)}
                  >
                    {active ? <Check size={12} /> : <EyeOff size={12} />}{" "}
                    {sec.label}
                  </button>
                );
              })}
            </div>
          </Group>
          <Group aria-label="Details to include">
            <span>
              Details{" "}
              <small>(candidate names and vote totals always show)</small>
            </span>
            <div>
              {FIELDS.map((f) => {
                const active = fields.includes(f.key);
                const sectionOn = sections.includes(f.section);
                return (
                  <button
                    key={f.key}
                    type="button"
                    aria-pressed={active && sectionOn}
                    disabled={!sectionOn}
                    title={
                      sectionOn
                        ? undefined
                        : "Turn this section on to use this detail"
                    }
                    onClick={() => toggleField(f.key)}
                  >
                    {active && sectionOn ? (
                      <Check size={12} />
                    ) : (
                      <EyeOff size={12} />
                    )}{" "}
                    {f.label}
                  </button>
                );
              })}
            </div>
          </Group>
        </Body>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={!report.data || sections.length === 0 || busy}
            onClick={download}
          >
            <FileText size={16} /> {busy ? "Building…" : "Download PDF"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
