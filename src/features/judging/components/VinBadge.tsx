import { Badge } from "@/shared/components";
import type { Candidate } from "@/features/candidates/types";

// The VIN verification outcome, as judges see it.
export function VinBadge({ c }: { c: Candidate }) {
  if (c.isVinVerified === true) return <Badge $tone="primary">Verified</Badge>;
  if (!c.draftVin && !c.vin) return <Badge>No VIN provided</Badge>;
  if (c.isVinVerified === false)
    return <Badge $tone="danger">Verification failed</Badge>;
  return <Badge>Not checked yet</Badge>;
}
