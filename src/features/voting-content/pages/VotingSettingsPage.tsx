import { PageHeader } from "@/shared/components";
import { VotingSettingsEditor } from "../components/VotingSettingsEditor";

export function VotingSettingsPage() {
  return (
    <>
      <PageHeader
        title="Voting settings"
        description="When the public can vote for finalists. Voting is free, with one vote per person."
      />
      <VotingSettingsEditor />
    </>
  );
}
