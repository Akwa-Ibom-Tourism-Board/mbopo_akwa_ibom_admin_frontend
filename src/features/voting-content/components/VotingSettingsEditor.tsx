import { useState } from "react";
import styled from "styled-components";
import { toast } from "sonner";
import {
  Button,
  Card,
  CardContent,
  Input,
  Label,
  LoadingState,
} from "@/shared/ui";
import { ConfirmDialog } from "@/shared/components";
import { VotingReportDialog } from "./VotingReportDialog";
import { formatDateTime, formatNumber } from "@/lib/formatting";
import {
  useSaveCodeChannel,
  useSaveVotingSettings,
  useVotingAction,
  useVotingSettings,
} from "../api/hooks";
import {
  CODE_CHANNEL_LABEL,
  VOTING_STATUS_LABEL,
  type CodeChannel,
  type VotingSettings,
} from "../types";

const Stack = styled.div`
  display: grid;
  gap: 16px;
  max-width: 560px;
`;

const Summary = styled.dl`
  display: flex;
  flex-wrap: wrap;
  gap: 32px;
  margin: 0;

  dt {
    color: ${({ theme }) => theme.colors.muted.foreground};
    font-size: 0.8125rem;
  }

  dd {
    margin: 4px 0 0;
    font-size: 1.25rem;
    font-weight: 700;
  }
`;

const Fields = styled.div`
  display: grid;
  gap: 16px;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));

  > div {
    display: grid;
    gap: 6px;
  }
`;

const Hint = styled.p`
  margin: 12px 0;
  color: ${({ theme }) => theme.colors.muted.foreground};
  font-size: 0.8125rem;
`;

const Err = styled.p`
  margin: 0 0 12px;
  color: ${({ theme }) => theme.colors.destructive.DEFAULT};
  font-size: 0.875rem;
`;

const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
`;

const Options = styled.div`
  display: grid;
  gap: 10px;
  margin: 12px 0;

  label {
    display: flex;
    align-items: center;
    gap: 10px;
    cursor: pointer;
    font-size: 0.9375rem;
  }
`;

const CHANNEL_HINT: Record<CodeChannel, string> = {
  email: "Voters can only ask for their code by email.",
  sms: "Voters can only ask for their code by text message (Nigerian numbers).",
  both: "Voters choose whether to get their code by email or text message.",
};

function CodeChannelForm({ settings }: { settings: VotingSettings }) {
  const save = useSaveCodeChannel();
  const [value, setValue] = useState<CodeChannel>(settings.codeChannel);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate(value, {
          onSuccess: () => toast.success("Voting code channel saved"),
          onError: (e) => toast.error(e.message),
        });
      }}
    >
      <Label>How voting codes are sent</Label>
      <Options role="radiogroup" aria-label="How voting codes are sent">
        {(Object.keys(CODE_CHANNEL_LABEL) as CodeChannel[]).map((option) => (
          <label key={option}>
            <input
              type="radio"
              name="code-channel"
              checked={value === option}
              onChange={() => setValue(option)}
            />
            {CODE_CHANNEL_LABEL[option]}
          </label>
        ))}
      </Options>
      <Hint>{CHANNEL_HINT[value]} Takes effect straight away.</Hint>
      <Actions>
        <Button
          type="submit"
          disabled={value === settings.codeChannel || save.isPending}
        >
          {save.isPending ? "Saving…" : "Save"}
        </Button>
      </Actions>
    </form>
  );
}

// <input type="datetime-local"> works in the device's own time zone.
const toInput = (iso: string | null) => {
  if (!iso) return "";
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
};

function ScheduleForm({ settings }: { settings: VotingSettings }) {
  const save = useSaveVotingSettings();
  const [opensAt, setOpensAt] = useState(toInput(settings.opensAt));
  const [closesAt, setClosesAt] = useState(toInput(settings.closesAt));
  const [confirmClear, setConfirmClear] = useState(false);

  const error =
    opensAt && closesAt && new Date(closesAt) <= new Date(opensAt)
      ? "Closing must be after opening."
      : null;
  const dirty =
    opensAt !== toInput(settings.opensAt) ||
    closesAt !== toInput(settings.closesAt);

  const submit = (
    next: { opensAt: string | null; closesAt: string | null },
    message: string,
  ) =>
    save.mutate(next, {
      onSuccess: () => {
        toast.success(message);
        setConfirmClear(false);
      },
      onError: (e) => toast.error(e.message),
    });

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit(
          {
            opensAt: new Date(opensAt).toISOString(),
            closesAt: new Date(closesAt).toISOString(),
          },
          "Voting schedule saved",
        );
      }}
    >
      <Fields>
        <div>
          <Label htmlFor="voting-opens">Voting opens</Label>
          <Input
            id="voting-opens"
            type="datetime-local"
            value={opensAt}
            onChange={(e) => setOpensAt(e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="voting-closes">Voting closes</Label>
          <Input
            id="voting-closes"
            type="datetime-local"
            value={closesAt}
            onChange={(e) => setClosesAt(e.target.value)}
          />
        </div>
      </Fields>
      <Hint>
        Times are in this device's time zone (
        {Intl.DateTimeFormat().resolvedOptions().timeZone}). Candidates appear
        on the voting site once Grand Finale Round 1 is opened.
      </Hint>
      {error && <Err role="alert">{error}</Err>}
      <Actions>
        <Button
          type="submit"
          disabled={
            !opensAt || !closesAt || !!error || !dirty || save.isPending
          }
        >
          {save.isPending ? "Saving…" : "Save schedule"}
        </Button>
        {settings.opensAt && (
          <Button
            type="button"
            variant="outline"
            onClick={() => setConfirmClear(true)}
          >
            Clear schedule
          </Button>
        )}
      </Actions>
      <ConfirmDialog
        open={confirmClear}
        onOpenChange={setConfirmClear}
        title="Clear the voting schedule?"
        description="Voting stops until new times are saved. Votes already cast are kept."
        destructive
        confirmLabel="Clear"
        loading={save.isPending}
        onConfirm={() =>
          submit({ opensAt: null, closesAt: null }, "Voting schedule cleared")
        }
      />
    </form>
  );
}

const ACTIONS = {
  open: {
    title: "Open voting now?",
    description: "The public can vote for finalists straight away.",
    confirmLabel: "Open voting",
    done: "Voting is open",
    destructive: false,
  },
  close: {
    title: "Close voting now?",
    description: "No more votes will be accepted. Votes already cast are kept.",
    confirmLabel: "Close voting",
    done: "Voting is closed",
    destructive: true,
  },
  "reset-votes": {
    title: "Reset all votes?",
    description:
      "Every vote is permanently deleted and all candidates go back to zero. People who voted can vote again. This can't be undone.",
    confirmLabel: "Delete all votes",
    done: "All votes have been reset",
    destructive: true,
  },
} as const;

function VotingControls({ settings }: { settings: VotingSettings }) {
  const run = useVotingAction();
  const [pending, setPending] = useState<keyof typeof ACTIONS | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const action = pending ? ACTIONS[pending] : null;

  return (
    <>
      <Actions style={{ marginTop: 20 }}>
        {settings.status === "open" ? (
          <Button type="button" onClick={() => setPending("close")}>
            Close voting now
          </Button>
        ) : (
          <Button type="button" onClick={() => setPending("open")}>
            Open voting now
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          onClick={() => setReportOpen(true)}
        >
          Compile voting report
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => setPending("reset-votes")}
        >
          Reset all votes
        </Button>
      </Actions>
      <VotingReportDialog open={reportOpen} onOpenChange={setReportOpen} />
      <ConfirmDialog
        open={!!pending}
        onOpenChange={(open) => !open && setPending(null)}
        title={action?.title ?? ""}
        description={action?.description}
        destructive={action?.destructive}
        confirmLabel={action?.confirmLabel}
        loading={run.isPending}
        onConfirm={() =>
          pending &&
          run.mutate(pending, {
            onSuccess: () => {
              toast.success(ACTIONS[pending].done);
              setPending(null);
            },
            onError: (e) => toast.error(e.message),
          })
        }
      />
    </>
  );
}

export function VotingSettingsEditor() {
  const { data, isLoading, error } = useVotingSettings();

  if (isLoading) return <LoadingState />;
  if (!data)
    return (
      <Err role="alert">
        {error?.message ?? "Couldn't load voting settings."}
      </Err>
    );

  return (
    <Stack>
      <Card>
        <CardContent style={{ paddingTop: 20 }}>
          <Summary>
            <div>
              <dt>Status</dt>
              <dd>{VOTING_STATUS_LABEL[data.status]}</dd>
            </div>
            <div>
              <dt>Votes cast</dt>
              <dd>{formatNumber(data.totalVotes)}</dd>
            </div>
            {data.closesAt && (
              <div>
                <dt>{data.status === "closed" ? "Closed" : "Closes"}</dt>
                <dd>{formatDateTime(data.closesAt)}</dd>
              </div>
            )}
          </Summary>
          <VotingControls settings={data} />
        </CardContent>
      </Card>
      <Card>
        <CardContent style={{ paddingTop: 20 }}>
          <CodeChannelForm key={data.codeChannel} settings={data} />
        </CardContent>
      </Card>
      <Card>
        <CardContent style={{ paddingTop: 20 }}>
          {/* Remounts with fresh values after a save. */}
          <ScheduleForm
            key={`${data.opensAt}-${data.closesAt}`}
            settings={data}
          />
        </CardContent>
      </Card>
    </Stack>
  );
}
