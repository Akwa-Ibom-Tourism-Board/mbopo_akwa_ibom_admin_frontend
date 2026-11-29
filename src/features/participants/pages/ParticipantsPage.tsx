import { useMemo, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import styled from "styled-components";
import { toast } from "sonner";
import { PageHeader, Tabs, type TabItem } from "@/shared/components";
import { ChevronDown, Download } from "lucide-react";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui";
import { useCan } from "@/lib/rbac";
import { friendlyMessage } from "@/lib/http";
// import { useApplicants } from "@/features/applicants/api/hooks";
// import { ApplicantTable } from "@/features/applicants/components/ApplicantTable";
import { ContestantsList } from "@/features/candidates/components/ContestantsList";
import {
  exportUnverifiedVins,
  exportVerifiedVins,
} from "@/features/candidates/api";
import { ApplicantsList } from "../components/ApplicantsList";
import { CopyContactsDialog } from "../components/CopyContactsDialog";

// Its own flex group (rather than letting each button land as a separate
// child of PageHeader's own row) so they cluster together and wrap onto
// their own line(s) as a unit on a narrow phone screen, instead of either
// overflowing sideways or getting spread out by the header's
// justify-content: space-between.
const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
`;

type VinExport = "unverified" | "verified";

type TabId = "candidates" | "applicants" | "contestants";

const TABS: TabItem<TabId>[] = [
  { id: "candidates", label: "Candidates" },
  { id: "applicants", label: "Applicants" },
  { id: "contestants", label: "Contestants" },
];

const DESCRIPTIONS: Record<TabId, string> = {
  candidates:
    "Everyone who has registered on the platform, whatever stage they're at.",
  applicants:
    "Started an application but haven't submitted it yet. Once submitted, they move to Contestants.",
  contestants: "Every fully-submitted application, in one place.",
};

// function CandidatesTab() {
//   const { data, isLoading } = useApplicants({ limit: 200 });
//   return <ApplicantTable applicants={data?.applicants} isLoading={isLoading} />;
// }

// function ApplicantsTab() {
//   // Hardcoded to in-progress — a candidate who hasn't started at all belongs
//   // on the Candidates tab, one who's submitted belongs on Contestants.
//   const { data, isLoading } = useApplicants({
//     limit: 200,
//     status: "in_progress",
//   });
//   return <ApplicantTable applicants={data?.applicants} isLoading={isLoading} />;
// }

export function ParticipantsPage() {
  // Not a route param — the three tabs are literal paths (see routes.tsx),
  // so /participants/candidates etc. don't collide with a real
  // /participants/:id in React Router's matching.
  const tab = useLocation().pathname.split("/")[2];
  const navigate = useNavigate();
  const can = useCan();
  const [copyOpen, setCopyOpen] = useState(false);
  const [vinExportPending, setVinExportPending] = useState<VinExport | null>(
    null,
  );

  const runVinExport = async (kind: VinExport) => {
    setVinExportPending(kind);
    try {
      await (kind === "unverified"
        ? exportUnverifiedVins()
        : exportVerifiedVins());
    } catch (error) {
      toast.error(
        friendlyMessage(error, "Couldn't download the file — try again."),
      );
    } finally {
      setVinExportPending(null);
    }
  };

  const canSeeApplicantTabs = can("applicants.view");
  const canSeeContestants = can("candidates.view");
  const canCopyContacts = can("applicants.manage");
  const canExportVins = can("candidates.editDetails");
  const tabs = useMemo(
    () =>
      TABS.filter((t) =>
        t.id === "contestants" ? canSeeContestants : canSeeApplicantTabs,
      ),
    [canSeeApplicantTabs, canSeeContestants],
  );

  const activeTab = tabs.some((t) => t.id === tab)
    ? (tab as TabId)
    : tabs[0]?.id;

  if (!activeTab) {
    // Shouldn't happen — the route is itself gated behind participants.view
    // — but fall back gracefully rather than render an empty shell.
    return <Navigate to="/dashboard" replace />;
  }
  if (tab !== activeTab) {
    return <Navigate to={`/participants/${activeTab}`} replace />;
  }

  return (
    <>
      <PageHeader
        title="Participants"
        description={DESCRIPTIONS[activeTab]}
        actions={
          (canCopyContacts || canExportVins) && (
            <Actions>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" disabled={!!vinExportPending}>
                    <Download size={16} />
                    {vinExportPending ? "Downloading…" : "Export"}
                    <ChevronDown size={14} />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  {canCopyContacts && (
                    <DropdownMenuItem onSelect={() => setCopyOpen(true)}>
                      Contacts &amp; export
                    </DropdownMenuItem>
                  )}
                  {canExportVins && activeTab === "contestants" && (
                    <>
                      <DropdownMenuItem
                        onSelect={() => void runVinExport("verified")}
                      >
                        Download verified VINs
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onSelect={() => void runVinExport("unverified")}
                      >
                        Download unverified VINs
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </Actions>
          )
        }
      />
      <Tabs
        tabs={tabs}
        value={activeTab}
        onChange={(t) => navigate(`/participants/${t}`)}
      />
      {activeTab === "candidates" && <ApplicantsList />}
      {activeTab === "applicants" && <ApplicantsList status="in_progress" />}
      {activeTab === "contestants" && <ContestantsList />}
      {canCopyContacts && (
        <CopyContactsDialog
          open={copyOpen}
          onClose={() => setCopyOpen(false)}
        />
      )}
    </>
  );
}
