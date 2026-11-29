// The competition is a fixed sequence of "stages of elimination". Each one is
// opened by an Admin or Super Admin, judged, then finalized (results
// submitted) by a Judge, and closed by an Admin or Super Admin before the
// next can be opened:
//   Auditions → Grand Finale Round 1 … Round 5
// (The Grand Finale is one stage in the selection document, split here into
// its five rounds because each round cuts the field. Auditions used to be
// two separate stages — Local Government, then Senatorial — merged into
// one, judged manually with no automatic per-LGA/per-district quota.)
export type CandidateStage = "auditions" | "grand_finale";

export type PhaseId =
  "auditions" | "gf-r1" | "gf-r2" | "gf-r3" | "gf-r4" | "gf-r5";

export interface PhaseDef {
  id: PhaseId;
  label: string;
  stage: CandidateStage;
  // Sidebar/title grouping for the Grand Finale rounds.
  group?: string;
  path: string;
}

const defs: Omit<PhaseDef, "path">[] = [
  { id: "auditions", label: "Auditions", stage: "auditions" },
  {
    id: "gf-r1",
    label: "Round 1",
    stage: "grand_finale",
    group: "Grand Finale",
  },
  {
    id: "gf-r2",
    label: "Round 2",
    stage: "grand_finale",
    group: "Grand Finale",
  },
  {
    id: "gf-r3",
    label: "Round 3",
    stage: "grand_finale",
    group: "Grand Finale",
  },
  {
    id: "gf-r4",
    label: "Round 4",
    stage: "grand_finale",
    group: "Grand Finale",
  },
  {
    id: "gf-r5",
    label: "Round 5",
    stage: "grand_finale",
    group: "Grand Finale",
  },
];

export const PHASES: readonly PhaseDef[] = defs.map((d) => ({
  ...d,
  path: `/stages/${d.id}`,
}));

export const isPhaseId = (value: string | undefined): value is PhaseId =>
  PHASES.some((p) => p.id === value);

export const phaseIndex = (id: PhaseId) => PHASES.findIndex((p) => p.id === id);

// `id` is typed as PhaseId, but it often arrives from live server data (an
// open PhaseState row, a candidate's eliminatedAtPhase, …) that this build's
// PHASES list was never told about — e.g. mid-migration, or a stage id from
// before a rename. Falling back to a stub keeps a stale id from crashing the
// whole page; callers see an honest "Unknown stage" instead of a blank screen.
const UNKNOWN_PHASE: PhaseDef = {
  id: "auditions",
  label: "Unknown stage",
  stage: "auditions",
  path: "/stages/unknown",
};

export const getPhaseDef = (id: PhaseId) =>
  PHASES[phaseIndex(id)] ?? UNKNOWN_PHASE;

export const prevPhaseId = (id: PhaseId): PhaseId | undefined =>
  PHASES[phaseIndex(id) - 1]?.id;

export const nextPhaseId = (id: PhaseId): PhaseId | undefined =>
  PHASES[phaseIndex(id) + 1]?.id;

export const stageOfPhase = (id: PhaseId) => getPhaseDef(id).stage;

// "Auditions", "Grand Finale · Round 2"
export const phaseTitle = (id: PhaseId) => {
  const p = getPhaseDef(id);
  return p.group ? `${p.group} · ${p.label}` : p.label;
};
