import { useState } from "react";
import styled from "styled-components";
import { ImageOff, Maximize2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui";

// The whole thumbnail is the tap target (not a small icon button on top of
// it) — easier to hit on a phone, and friendlier for an elderly judge who
// may not notice a tiny overlay control.
const Thumb = styled.button`
  position: relative;
  display: block;
  width: 100%;
  height: 160px;
  padding: 0;
  overflow: hidden;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ theme }) => theme.colors.muted.DEFAULT};
  cursor: pointer;

  img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
`;

const Expand = styled.span`
  position: absolute;
  right: 8px;
  bottom: 8px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 9px;
  border-radius: ${({ theme }) => theme.radii.full};
  background: rgba(0, 0, 0, 0.6);
  color: #fff;
  font-size: 0.6875rem;
  font-weight: 700;
`;

const Empty = styled.div`
  display: flex;
  height: 100%;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  color: ${({ theme }) => theme.colors.muted.foreground};
  font-size: 0.75rem;
  text-align: center;
`;

const Label = styled.p`
  margin: 8px 0 0;
  font-size: 0.8125rem;
  font-weight: 600;
  text-align: center;
`;

// A document photo that enlarges full-screen on tap — used by the judge's
// scoring page for full-length images and the certificate of origin, where
// reading fine detail at thumbnail size isn't realistic.
export function ZoomableThumb({
  label,
  url,
}: {
  label: string;
  url: string | null | undefined;
}) {
  const [open, setOpen] = useState(false);

  if (!url) {
    return (
      <div>
        <Thumb as="div" aria-disabled>
          <Empty>
            <ImageOff size={22} />
            Not provided
          </Empty>
        </Thumb>
        <Label>{label}</Label>
      </div>
    );
  }

  return (
    <div>
      <Thumb
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Enlarge ${label}`}
      >
        <img src={url} alt={label} />
        <Expand>
          <Maximize2 size={12} /> Enlarge
        </Expand>
      </Thumb>
      <Label>{label}</Label>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent style={{ maxWidth: 720 }}>
          <DialogHeader>
            <DialogTitle>{label}</DialogTitle>
            <DialogDescription />
          </DialogHeader>
          <img
            src={url}
            alt={label}
            style={{ width: "100%", maxHeight: "75vh", objectFit: "contain" }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
