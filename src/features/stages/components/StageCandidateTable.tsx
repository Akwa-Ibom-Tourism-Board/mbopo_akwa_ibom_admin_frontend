import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { SlidersHorizontal, X } from "lucide-react";
import styled from "styled-components";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Button,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui";
import {
  Badge,
  DataTable,
  type DataTableColumn,
  type BadgeTone,
} from "@/shared/components";
import { AKWA_IBOM_LGAS, SENATORIAL_DISTRICTS } from "@/lib/constants";
import type { PhaseId } from "@/lib/phases";
import { usePersistedState } from "@/shared/hooks/usePersistedState";
import {
  ActiveChip,
  ActiveChips,
  FilterField,
  FilterFoot,
  FilterGrid,
  FilterPanel,
} from "@/shared/components/DataTable.styles";
import { OUTCOME_LABELS, type Outcome } from "../types";
import type { Participant } from "../utils/participants";

const NameCell = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  font-weight: 600;

  > div {
    min-width: 0;
  }

  small {
    display: none;
    color: ${({ theme }) => theme.colors.muted.foreground};
    font-size: 0.75rem;
    font-weight: 500;
  }

  /* On phones the LGA column is hidden, so it moves under the name. */
  @media (max-width: 767px) {
    small {
      display: block;
    }
  }
`;

const OUTCOME_TONE: Record<Outcome, BadgeTone> = {
  incoming: "secondary",
  competing: "primary",
  advanced: "primary",
  eliminated: "neutral",
  disqualified: "danger",
  winner: "success",
};

const ALL = "all";

function Filter({
  label,
  allLabel,
  value,
  onChange,
  options,
}: {
  label: string;
  allLabel: string;
  value: string;
  onChange: (v: string) => void;
  options: readonly { value: string; label: string }[];
}) {
  return (
    <FilterField>
      <span>{label}</span>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger aria-label={label} style={{ width: "100%" }}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>{allLabel}</SelectItem>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FilterField>
  );
}

// The candidate list shown on every stage page. Judges get extra columns,
// row actions and the bulk-disqualify bar through the optional props;
// Admin/Super Admin get read-only score columns the same way (StagePage).
// Filters live behind one "Filters" button, and the list remembers its
// search, filters, sort, page and scroll position — so opening a candidate
// and coming back lands exactly where you were.
export function StageCandidateTable({
  rows,
  phaseId,
  extraColumns = [],
  rowActions,
  bulkActions,
  isRowSelectable,
  detailTab,
  scoredIds,
  scoredLabels = { yes: "Scored", no: "Not scored yet" },
}: {
  rows: Participant[];
  // Used to keep the candidate's page inside this stage (and to return here).
  phaseId?: PhaseId;
  extraColumns?: DataTableColumn<Participant>[];
  rowActions?: (row: Participant) => ReactNode;
  bulkActions?: (selected: Participant[], clear: () => void) => ReactNode;
  isRowSelectable?: (row: Participant) => boolean;
  // Opens the participant page on this tab (e.g. "scores") instead of Overview.
  detailTab?: string;
  // Candidate ids that have been scored. Providing it adds a "Scoring" filter.
  scoredIds?: ReadonlySet<string>;
  scoredLabels?: { yes: string; no: string };
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const key = phaseId ? `stage:${phaseId}` : undefined;
  const [lga, setLga] = usePersistedState(key && `${key}:lga`, ALL);
  const [district, setDistrict] = usePersistedState(
    key && `${key}:district`,
    ALL,
  );
  const [outcome, setOutcome] = usePersistedState(key && `${key}:outcome`, ALL);
  const [scoring, setScoring] = usePersistedState(key && `${key}:scoring`, ALL);
  const [panelOpen, setPanelOpen] = useState(false);
  const scoringOn = !!scoredIds && scoring !== ALL;

  const filtered = useMemo(
    () =>
      rows.filter(
        ({ candidate: c, outcome: o }) =>
          (lga === ALL || c.lga === lga) &&
          (district === ALL || c.senatorialDistrict === district) &&
          (outcome === ALL || o === outcome) &&
          (!scoringOn || scoredIds!.has(c.id) === (scoring === "scored")),
      ),
    [rows, lga, district, outcome, scoring, scoringOn, scoredIds],
  );

  // Put the page back where it was after returning from a candidate.
  const scrollKey = key && `scroll:${key}`;
  useEffect(() => {
    if (!scrollKey) return;
    let y = 0;
    try {
      y = Number(sessionStorage.getItem(scrollKey) ?? 0);
      sessionStorage.removeItem(scrollKey);
    } catch {
      return;
    }
    if (y > 0) requestAnimationFrame(() => window.scrollTo(0, y));
  }, [scrollKey]);

  type ActiveFilter = { id: string; text: string; clear: () => void };
  const active = [
    outcome !== ALL && {
      id: "outcome",
      text: OUTCOME_LABELS[outcome as Outcome],
      clear: () => setOutcome(ALL),
    },
    district !== ALL && {
      id: "district",
      text: district,
      clear: () => setDistrict(ALL),
    },
    lga !== ALL && { id: "lga", text: lga, clear: () => setLga(ALL) },
    scoringOn && {
      id: "scoring",
      text: scoring === "scored" ? scoredLabels.yes : scoredLabels.no,
      clear: () => setScoring(ALL),
    },
  ].filter((x): x is ActiveFilter => !!x);
  const clearAll = () => {
    setOutcome(ALL);
    setDistrict(ALL);
    setLga(ALL);
    setScoring(ALL);
  };

  const columns: DataTableColumn<Participant>[] = [
    {
      id: "name",
      header: "Candidate",
      sortValue: (r) => r.candidate.name,
      cell: ({ candidate: c }) => (
        <NameCell>
          <Avatar>
            <AvatarImage src={c.photo ?? undefined} alt="" />
            <AvatarFallback>{c.name[0]}</AvatarFallback>
          </Avatar>
          <div>
            {c.name}
            <small>{c.lga}</small>
          </div>
        </NameCell>
      ),
    },
    {
      id: "lga",
      header: "LGA",
      hideOnMobile: true,
      sortValue: (r) => r.candidate.lga ?? "",
      cell: (r) => r.candidate.lga,
    },
    {
      id: "district",
      header: "District",
      hideOnMobile: true,
      sortValue: (r) => r.candidate.senatorialDistrict ?? "",
      cell: (r) => r.candidate.senatorialDistrict,
    },
    {
      id: "outcome",
      header: "Standing",
      sortValue: (r) => OUTCOME_LABELS[r.outcome],
      cell: (r) => (
        <Badge $tone={OUTCOME_TONE[r.outcome]}>
          {OUTCOME_LABELS[r.outcome]}
        </Badge>
      ),
    },
    ...extraColumns,
  ];

  const openCandidate = (r: Participant) => {
    if (scrollKey) {
      try {
        sessionStorage.setItem(scrollKey, String(window.scrollY));
      } catch {
        /* position just isn't remembered */
      }
    }
    const base = phaseId
      ? `/stages/${phaseId}/participants/${r.candidate.applicantId}`
      : `/participants/${r.candidate.applicantId}`;
    navigate(`${base}${detailTab ? `?tab=${detailTab}` : ""}`, {
      state: { from: location.pathname + location.search },
    });
  };

  return (
    <DataTable
      columns={columns}
      rows={filtered}
      getRowId={(r) => r.candidate.id}
      searchText={(r) => `${r.candidate.name} ${r.candidate.lga}`}
      searchPlaceholder="Search by name or LGA"
      persistKey={key}
      compactOnMobile
      onRowClick={openCandidate}
      emptyMessage="No candidates match these filters."
      rowActions={rowActions}
      bulkActions={bulkActions}
      isRowSelectable={isRowSelectable}
      filters={
        <Button
          type="button"
          variant="outline"
          aria-expanded={panelOpen}
          onClick={() => setPanelOpen((o) => !o)}
        >
          <SlidersHorizontal size={16} /> Filters
          {active.length > 0 && <Badge $tone="primary">{active.length}</Badge>}
        </Button>
      }
      filterPanel={
        panelOpen ? (
          <FilterPanel>
            <FilterGrid>
              {scoredIds && (
                <Filter
                  label="Scoring"
                  allLabel="Everyone"
                  value={scoring}
                  onChange={setScoring}
                  options={[
                    { value: "scored", label: scoredLabels.yes },
                    { value: "unscored", label: scoredLabels.no },
                  ]}
                />
              )}
              <Filter
                label="Standing"
                allLabel="All standings"
                value={outcome}
                onChange={setOutcome}
                options={Object.entries(OUTCOME_LABELS).map(
                  ([value, label]) => ({ value, label }),
                )}
              />
              <Filter
                label="District"
                allLabel="All districts"
                value={district}
                onChange={setDistrict}
                options={SENATORIAL_DISTRICTS.map((d) => ({
                  value: d,
                  label: d,
                }))}
              />
              <Filter
                label="LGA"
                allLabel="All LGAs"
                value={lga}
                onChange={setLga}
                options={AKWA_IBOM_LGAS.map((l) => ({ value: l, label: l }))}
              />
            </FilterGrid>
            <FilterFoot>
              {active.length > 0 && (
                <Button variant="ghost" onClick={clearAll}>
                  Clear all
                </Button>
              )}
              <Button onClick={() => setPanelOpen(false)}>Done</Button>
            </FilterFoot>
          </FilterPanel>
        ) : active.length > 0 ? (
          <ActiveChips aria-label="Active filters">
            {active.map((f) => (
              <ActiveChip
                key={f.id}
                type="button"
                aria-label={`Remove filter ${f.text}`}
                onClick={f.clear}
              >
                {f.text} <X size={12} />
              </ActiveChip>
            ))}
          </ActiveChips>
        ) : null
      }
    />
  );
}
