import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button, Input } from "@/shared/ui";
import {
  Badge,
  ConfirmDialog,
  DataTable,
  PageHeader,
  type DataTableColumn,
} from "@/shared/components";
import { formatDate } from "@/lib/formatting";
import { friendlyMessage } from "@/lib/http";
import { useCreateGroup, useGroups } from "../api/hooks";
import type { GroupSummary } from "../types";

const columns: DataTableColumn<GroupSummary>[] = [
  {
    id: "name",
    header: "Group",
    sortValue: (g) => g.name,
    cell: (g) => <strong>{g.name}</strong>,
  },
  {
    id: "judges",
    header: "Judges",
    cell: (g) =>
      g.judgeNames.length ? (
        <span style={{ display: "inline-flex", flexWrap: "wrap", gap: 6 }}>
          {g.judgeNames.map((name) => (
            <Badge key={name}>{name}</Badge>
          ))}
        </span>
      ) : (
        <Badge $tone="danger">No judges yet</Badge>
      ),
  },
  {
    id: "candidates",
    header: "Contestants",
    sortValue: (g) => g.candidateCount,
    cell: (g) => `${g.candidateCount}`,
  },
  {
    id: "createdAt",
    header: "Created",
    sortValue: (g) => g.createdAt,
    cell: (g) => formatDate(g.createdAt),
  },
];

export function GroupsPage() {
  const navigate = useNavigate();
  const { data, isLoading } = useGroups();
  const createGroup = useCreateGroup();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");

  return (
    <>
      <PageHeader
        title="Judge groups"
        description="Split contestants into panels, each judged by one or more assigned judges. A judge with no group sees no contestants at all."
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus size={16} /> Create group
          </Button>
        }
      />
      <DataTable
        columns={columns}
        rows={data}
        getRowId={(g) => g.id}
        isLoading={isLoading}
        searchText={(g) => `${g.name} ${g.judgeNames.join(" ")}`}
        searchPlaceholder="Search groups"
        onRowClick={(g) => navigate(`/groups/${g.id}`)}
        emptyMessage="No groups yet — create one to start assigning judges and contestants."
      />

      <ConfirmDialog
        open={creating}
        onOpenChange={(open) => {
          setCreating(open);
          if (!open) setName("");
        }}
        title="Create a judge group"
        description="Give it a name you'll recognize — you can rename it later."
        confirmLabel="Create"
        confirmDisabled={!name.trim()}
        loading={createGroup.isPending}
        onConfirm={() =>
          createGroup.mutate(name.trim(), {
            onSuccess: (group) => {
              toast.success(`"${group.name}" created`);
              setCreating(false);
              setName("");
              navigate(`/groups/${group.id}`);
            },
            onError: (error) =>
              toast.error(
                friendlyMessage(
                  error,
                  "Couldn't create this group — try again.",
                ),
              ),
          })
        }
      >
        <Input
          autoFocus
          placeholder="e.g. Panel A"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={150}
        />
      </ConfirmDialog>
    </>
  );
}
