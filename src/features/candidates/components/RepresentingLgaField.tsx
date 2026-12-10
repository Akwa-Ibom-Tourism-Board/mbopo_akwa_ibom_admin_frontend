import { useState } from "react";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button, Combobox } from "@/shared/ui";
import { Badge } from "@/shared/components";
import { AKWA_IBOM_LGAS } from "@/lib/constants";
import { friendlyMessage } from "@/lib/http";
import { useSetRepresentingLga } from "../api/hooks";

// The LGA a contestant represents, with an inline editor for Admins.
export function RepresentingLgaField({
  candidateId,
  value,
  ownLga,
  editable,
}: {
  candidateId: string;
  value: string | null | undefined;
  ownLga: string | null | undefined;
  editable: boolean;
}) {
  const save = useSetRepresentingLga();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value ?? ownLga ?? "");
  const current = value ?? ownLga ?? null;
  const changed = !!current && !!ownLga && current !== ownLga;

  if (!editing) {
    return (
      <span
        style={{
          display: "inline-flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 8,
        }}
      >
        {current ?? "—"}
        {changed && <Badge $tone="secondary">Changed</Badge>}
        {editable && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setDraft(current ?? "");
              setEditing(true);
            }}
          >
            <Pencil size={14} /> Change
          </Button>
        )}
      </span>
    );
  }

  return (
    <span style={{ display: "flex", flexWrap: "wrap", gap: 8, width: "100%" }}>
      <span style={{ flex: "1 1 200px", minWidth: 0 }}>
        <Combobox
          value={draft}
          onValueChange={setDraft}
          options={AKWA_IBOM_LGAS}
          placeholder="Choose an LGA"
          searchPlaceholder="Search LGAs"
        />
      </span>
      <Button
        size="sm"
        disabled={!draft || save.isPending}
        onClick={() =>
          save.mutate([{ id: candidateId, lga: draft }], {
            onSuccess: () => {
              toast.success(`Now representing ${draft}`);
              setEditing(false);
            },
            onError: (e) =>
              toast.error(friendlyMessage(e, "Couldn't save the change.")),
          })
        }
      >
        Save
      </Button>
      <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
        Cancel
      </Button>
    </span>
  );
}
