import type { ReactNode } from "react";
import styled from "styled-components";
import { Lock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui";
import { media } from "@/theme";

// Below `sm`, a fixed label column squeezes long answers into a narrow strip
// (see the mobile bug report) — stack label-over-value instead, and only
// switch to the two-column layout once there's room for it.
const Dl = styled.dl`
  display: grid;
  grid-template-columns: 1fr;
  gap: 4px 20px;
  margin: 0;
  font-size: 0.875rem;

  dt {
    color: ${({ theme }) => theme.colors.muted.foreground};
  }

  dd {
    margin: 0 0 10px;
    font-weight: 600;
    word-break: break-word;
  }

  ${media.sm} {
    grid-template-columns: minmax(110px, max-content) minmax(0, 1fr);
    gap: 10px 20px;

    dd {
      margin: 0;
    }
  }
`;

export interface Fact {
  label: string;
  value: ReactNode;
  // Comes from the verified identity — shown with a lock, never editable.
  locked?: boolean;
}

// A titled card of label/value rows. Empty values show as an em dash by
// default — pass emptyLabel (e.g. "Pending") to show something else, for a
// record that's legitimately still incomplete rather than oddly missing data.
export function FactCard({
  title,
  facts,
  action,
  note,
  emptyLabel = "—",
}: {
  title: string;
  facts: Fact[];
  action?: ReactNode;
  note?: string;
  emptyLabel?: string;
}) {
  return (
    <Card>
      <CardHeader>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <CardTitle>{title}</CardTitle>
          {action}
        </div>
      </CardHeader>
      <CardContent>
        {note && (
          <p style={{ margin: "0 0 14px", fontSize: "0.75rem", opacity: 0.7 }}>
            {note}
          </p>
        )}
        <Dl>
          {facts.map((f) => (
            <div key={f.label} style={{ display: "contents" }}>
              <dt>
                {f.label}
                {f.locked && (
                  <Lock
                    size={11}
                    aria-label="Locked"
                    style={{
                      marginLeft: 6,
                      verticalAlign: "-1px",
                      opacity: 0.6,
                    }}
                  />
                )}
              </dt>
              <dd>{f.value || emptyLabel}</dd>
            </div>
          ))}
        </Dl>
      </CardContent>
    </Card>
  );
}
