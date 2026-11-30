import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { toast } from "sonner";
import {
  Bell,
  CheckCircle2,
  FileEdit,
  Flag,
  Mail,
  Search,
  Send,
  Shuffle,
  UserPlus,
  UserRound,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  Button,
  Checkbox,
  Input,
  Label,
  LoadingState,
  Spinner,
  Switch,
  Textarea,
} from "@/shared/ui";
import {
  ConfirmDialog,
  EmptyState,
  PageHeader,
  Tabs,
} from "@/shared/components";
import { Pager } from "@/shared/components/Pager";
import { useGroups } from "@/features/groups/api/hooks";
import { formatRelative } from "@/lib/formatting";
import {
  useAudiencePreview,
  useBroadcasts,
  useRecipientSearch,
  useSendBroadcast,
  type Audience,
  type AudienceKind,
  type CandidateStatus,
  type RecipientOption,
} from "../api";
import * as S from "./NotificationsPage.styles";

const AUDIENCES: {
  kind: AudienceKind;
  label: string;
  hint: string;
  icon: LucideIcon;
}[] = [
  {
    kind: "submitted",
    label: "Candidates",
    hint: "Everyone who submitted",
    icon: CheckCircle2,
  },
  {
    kind: "groups",
    label: "Judge groups",
    hint: "Candidates in chosen groups",
    icon: Shuffle,
  },
  {
    kind: "status",
    label: "By status",
    hint: "Active, advanced, etc.",
    icon: Flag,
  },
  {
    kind: "drafts",
    label: "Unfinished drafts",
    hint: "Started, not submitted",
    icon: FileEdit,
  },
  {
    kind: "not_started",
    label: "Not started",
    hint: "Registered, no application",
    icon: UserRound,
  },
  {
    kind: "all",
    label: "Everyone",
    hint: "Every participant account",
    icon: Users,
  },
  {
    kind: "users",
    label: "Specific people",
    hint: "Search and pick",
    icon: UserPlus,
  },
];

const STATUSES: { id: CandidateStatus; label: string }[] = [
  { id: "active", label: "Active" },
  { id: "advanced", label: "Advanced" },
  { id: "eliminated", label: "Not continuing" },
  { id: "disqualified", label: "Disqualified" },
  { id: "winner", label: "Winner" },
];

const STATUS_HINT: Record<RecipientOption["applicationStatus"], string> = {
  submitted: "Submitted",
  draft: "Draft",
  not_started: "Not started",
};

const TITLE_MAX = 150;
const BODY_MAX = 3000;

function useDebounced(value: string, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

function Compose() {
  const [kind, setKind] = useState<AudienceKind>("submitted");
  const [statuses, setStatuses] = useState<CandidateStatus[]>(["active"]);
  const [groupIds, setGroupIds] = useState<string[]>([]);
  const [people, setPeople] = useState<RecipientOption[]>([]);
  const [search, setSearch] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [sendEmail, setSendEmail] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const groups = useGroups();
  const debouncedSearch = useDebounced(search.trim());
  const results = useRecipientSearch(kind === "users" ? debouncedSearch : "");
  const send = useSendBroadcast();

  // Null while the chosen audience still needs a selection.
  const audience = useMemo<Audience | null>(() => {
    if (kind === "status") return statuses.length ? { kind, statuses } : null;
    if (kind === "groups") return groupIds.length ? { kind, groupIds } : null;
    if (kind === "users")
      return people.length ? { kind, userIds: people.map((p) => p.id) } : null;
    return { kind };
  }, [kind, statuses, groupIds, people]);

  const preview = useAudiencePreview(audience);
  const count = audience ? preview.data?.count : 0;
  const ready =
    !!audience && !!title.trim() && !!body.trim() && (count ?? 0) > 0;

  const toggle = <T,>(list: T[], item: T) =>
    list.includes(item) ? list.filter((x) => x !== item) : [...list, item];

  const submit = () => {
    if (!audience) return;
    send.mutate(
      { title: title.trim(), body: body.trim(), audience, sendEmail },
      {
        onSuccess: (r) => {
          toast.success(
            `Sent to ${r.recipientCount} ${r.recipientCount === 1 ? "person" : "people"}`,
          );
          setConfirming(false);
          setTitle("");
          setBody("");
          setSendEmail(false);
        },
        onError: (e) =>
          toast.error(e instanceof Error ? e.message : "Couldn't send"),
      },
    );
  };

  return (
    <S.Layout>
      <S.Card>
        <S.Step>
          <S.StepHead>
            <span>1</span> Who should receive it?
          </S.StepHead>
          <S.AudienceGrid role="radiogroup" aria-label="Audience">
            {AUDIENCES.map(({ kind: k, label, hint, icon: Icon }) => (
              <S.AudienceOption
                key={k}
                type="button"
                role="radio"
                aria-checked={kind === k}
                $on={kind === k}
                onClick={() => setKind(k)}
              >
                <Icon size={18} />
                <strong>{label}</strong>
                <small>{hint}</small>
              </S.AudienceOption>
            ))}
          </S.AudienceGrid>

          {kind === "status" && (
            <S.Chips>
              {STATUSES.map((s) => (
                <S.Chip
                  key={s.id}
                  type="button"
                  aria-pressed={statuses.includes(s.id)}
                  $on={statuses.includes(s.id)}
                  onClick={() => setStatuses((l) => toggle(l, s.id))}
                >
                  {s.label}
                </S.Chip>
              ))}
            </S.Chips>
          )}

          {kind === "groups" &&
            (groups.isLoading ? (
              <Spinner />
            ) : !groups.data?.length ? (
              <S.Muted>No judge groups yet.</S.Muted>
            ) : (
              <S.CheckList>
                {groups.data.map((g) => (
                  <S.CheckRow key={g.id}>
                    <Checkbox
                      checked={groupIds.includes(g.id)}
                      onCheckedChange={() =>
                        setGroupIds((l) => toggle(l, g.id))
                      }
                    />
                    <span>{g.name}</span>
                    <small>
                      {g.candidateCount} candidate
                      {g.candidateCount === 1 ? "" : "s"}
                    </small>
                  </S.CheckRow>
                ))}
              </S.CheckList>
            ))}

          {kind === "users" && (
            <S.PeoplePicker>
              <S.SearchBox>
                <Search size={16} />
                <Input
                  aria-label="Search participants"
                  placeholder="Search by name or email"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </S.SearchBox>
              {debouncedSearch.length >= 2 && (
                <S.Results>
                  {results.isLoading ? (
                    <S.Muted>Searching…</S.Muted>
                  ) : !results.data?.users.length ? (
                    <S.Muted>Nobody matches “{debouncedSearch}”.</S.Muted>
                  ) : (
                    results.data.users.map((u) => {
                      const picked = people.some((p) => p.id === u.id);
                      return (
                        <S.ResultRow key={u.id}>
                          <div>
                            <strong>{u.name}</strong>
                            <small>
                              {u.email} · {STATUS_HINT[u.applicationStatus]}
                              {u.referenceCode ? ` · ${u.referenceCode}` : ""}
                            </small>
                          </div>
                          <Button
                            size="sm"
                            variant={picked ? "ghost" : "outline"}
                            disabled={picked}
                            onClick={() => setPeople((l) => [...l, u])}
                          >
                            {picked ? "Added" : "Add"}
                          </Button>
                        </S.ResultRow>
                      );
                    })
                  )}
                </S.Results>
              )}
              {people.length > 0 && (
                <S.Chips>
                  {people.map((p) => (
                    <S.Chip
                      key={p.id}
                      type="button"
                      $on
                      onClick={() =>
                        setPeople((l) => l.filter((x) => x.id !== p.id))
                      }
                      aria-label={`Remove ${p.name}`}
                    >
                      {p.name} <X size={14} />
                    </S.Chip>
                  ))}
                </S.Chips>
              )}
            </S.PeoplePicker>
          )}
        </S.Step>

        <S.Step>
          <S.StepHead>
            <span>2</span> Write the message
          </S.StepHead>
          <S.Field>
            <Label htmlFor="bc-title">Title</Label>
            <Input
              id="bc-title"
              placeholder="e.g. Auditions venue confirmed"
              maxLength={TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <S.Counter>
              {title.length}/{TITLE_MAX}
            </S.Counter>
          </S.Field>
          <S.Field>
            <Label htmlFor="bc-body">Message</Label>
            <Textarea
              id="bc-body"
              rows={7}
              placeholder="Write what you want them to know…"
              maxLength={BODY_MAX}
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
            <S.Counter>
              {body.length}/{BODY_MAX}
            </S.Counter>
          </S.Field>
          <S.ToggleRow>
            <div>
              <strong>
                <Mail size={16} /> Also send by email
              </strong>
              <small>
                Each recipient also gets this message in their inbox.
              </small>
            </div>
            <Switch
              checked={sendEmail}
              onCheckedChange={setSendEmail}
              aria-label="Also send by email"
            />
          </S.ToggleRow>
        </S.Step>
      </S.Card>

      <S.Side>
        <S.Card>
          <S.StepHead>
            <span>3</span> Review &amp; send
          </S.StepHead>
          <S.Reach>
            <S.ReachCount>
              {!audience ? (
                "—"
              ) : preview.isFetching && count === undefined ? (
                <Spinner />
              ) : (
                (count ?? 0).toLocaleString()
              )}
            </S.ReachCount>
            <div>
              <strong>{count === 1 ? "recipient" : "recipients"}</strong>
              <small>
                {!audience
                  ? kind === "users"
                    ? "Add at least one person."
                    : kind === "groups"
                      ? "Pick at least one group."
                      : "Pick at least one status."
                  : (preview.data?.label ?? "Counting…")}
              </small>
            </div>
          </S.Reach>

          <S.PreviewLabel>How it appears in their app</S.PreviewLabel>
          <S.Preview>
            <S.PreviewIcon>
              <Bell size={16} />
            </S.PreviewIcon>
            <div>
              <strong>{title.trim() || "Your title"}</strong>
              <p>{body.trim() || "Your message will appear here."}</p>
              <small>Just now</small>
            </div>
          </S.Preview>

          <Button
            size="lg"
            style={{ width: "100%" }}
            disabled={!ready || send.isPending}
            onClick={() => setConfirming(true)}
          >
            <Send size={16} /> Send notification
          </Button>
        </S.Card>
      </S.Side>

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Send this notification?"
        description={
          <>
            “{title.trim()}” goes to{" "}
            <strong>{(count ?? 0).toLocaleString()}</strong>{" "}
            {count === 1 ? "person" : "people"} ({preview.data?.label})
            {sendEmail ? ", in the app and by email" : " in the app"}. This
            can't be undone.
          </>
        }
        confirmLabel="Send now"
        loading={send.isPending}
        onConfirm={submit}
      />
    </S.Layout>
  );
}

function History() {
  const [page, setPage] = useState(1);
  const { data, isLoading, isFetching } = useBroadcasts(page);

  if (isLoading) return <LoadingState />;
  if (!data?.entries.length)
    return (
      <EmptyState
        icon={<Bell size={26} />}
        title="Nothing sent yet"
        message="Notifications you send will be listed here."
      />
    );

  return (
    <S.Card $flush>
      <S.HistoryList>
        {data.entries.map((e) => (
          <S.HistoryItem key={e.id}>
            <S.HistoryTop>
              <strong>{e.title}</strong>
              <time title={format(new Date(e.createdAt), "d MMM yyyy, h:mm a")}>
                {formatRelative(e.createdAt)}
              </time>
            </S.HistoryTop>
            <p>{e.body}</p>
            <S.Meta>
              <span>
                <Users size={14} /> {e.recipientCount.toLocaleString()} ·{" "}
                {e.audienceLabel}
              </span>
              {e.sendEmail && (
                <span>
                  <Mail size={14} /> Emailed
                </span>
              )}
              <span>By {e.sentBy}</span>
            </S.Meta>
          </S.HistoryItem>
        ))}
      </S.HistoryList>
      <Pager
        page={page}
        totalPages={data.meta.totalPages}
        total={data.meta.total}
        limit={data.meta.limit}
        onChange={setPage}
        isFetching={isFetching}
      />
    </S.Card>
  );
}

export function NotificationsPage() {
  const [tab, setTab] = useState<"compose" | "history">("compose");
  return (
    <>
      <PageHeader
        title="Notifications"
        description="Send an in-app notification to participants — everyone, candidates, a judge group, or specific people. It appears under Notifications in their dashboard, and can be emailed too."
      />
      <Tabs
        tabs={[
          { id: "compose", label: "New notification" },
          { id: "history", label: "Sent" },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === "compose" ? <Compose /> : <History />}
    </>
  );
}
