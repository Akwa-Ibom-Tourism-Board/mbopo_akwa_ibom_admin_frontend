import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import styled from "styled-components";
import { ImagePlus, Minus, Plus, RefreshCw, Upload } from "lucide-react";
import { toast } from "sonner";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui";
import { friendlyMessage } from "@/lib/http";
import { useChangeContestantAvatar } from "../api/hooks";

const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 15 * 1024 * 1024;
const OUTPUT_SIZE = 800;
const MAX_ZOOM = 4;

const Drop = styled.label<{ $over: boolean }>`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 240px;
  padding: 24px;
  border: 2px dashed
    ${({ theme, $over }) => ($over ? theme.colors.primary.DEFAULT : theme.colors.border)};
  border-radius: ${({ theme }) => theme.radii.xl};
  background: ${({ theme, $over }) =>
    $over
      ? theme.alpha(theme.colors.primary.DEFAULT, 0.06)
      : theme.colors.muted.DEFAULT};
  color: ${({ theme }) => theme.colors.muted.foreground};
  text-align: center;
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s;

  strong {
    color: ${({ theme }) => theme.colors.foreground};
  }

  input {
    display: none;
  }
`;

const Editor = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
  justify-items: center;
`;

const Viewport = styled.div`
  position: relative;
  width: min(320px, 100%);
  aspect-ratio: 1;
  overflow: hidden;
  border-radius: ${({ theme }) => theme.radii.xl};
  background: ${({ theme }) => theme.colors.muted.DEFAULT};
  touch-action: none;
  cursor: grab;
  user-select: none;

  &:active {
    cursor: grabbing;
  }

  img {
    position: absolute;
    top: 0;
    left: 0;
    max-width: none;
    transform-origin: 0 0;
    pointer-events: none;
  }

  /* Thirds grid, a framing aid. */
  &::after {
    content: "";
    position: absolute;
    inset: 0;
    pointer-events: none;
    border-radius: inherit;
    box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.85);
    background-image:
      linear-gradient(rgba(255, 255, 255, 0.35) 1px, transparent 1px),
      linear-gradient(90deg, rgba(255, 255, 255, 0.35) 1px, transparent 1px);
    background-size: 33.333% 33.333%;
    background-position: -1px -1px;
  }
`;

const Zoom = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  width: min(320px, 100%);

  input {
    flex: 1;
    accent-color: ${({ theme }) => theme.colors.primary.DEFAULT};
  }
`;

const Compare = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  color: ${({ theme }) => theme.colors.muted.foreground};
  font-size: 0.8125rem;

  img {
    width: 44px;
    height: 44px;
    border-radius: ${({ theme }) => theme.radii.lg};
    object-fit: cover;
  }
`;

const Progress = styled.div<{ $value: number }>`
  width: 100%;
  height: 6px;
  overflow: hidden;
  border-radius: 999px;
  background: ${({ theme }) => theme.colors.muted.DEFAULT};

  &::after {
    content: "";
    display: block;
    width: ${({ $value }) => $value}%;
    height: 100%;
    background: ${({ theme }) => theme.colors.primary.DEFAULT};
    transition: width 0.2s;
  }
`;

interface View {
  x: number;
  y: number;
  zoom: number;
}

// Pick an image, frame it in a square (drag to move, slider/wheel/pinch to
// zoom) and save it as the contestant's profile photo.
export function AvatarEditorDialog({
  candidateId,
  candidateName,
  currentPhoto,
  open,
  onOpenChange,
}: {
  candidateId: string;
  candidateName: string;
  currentPhoto: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const save = useChangeContestantAvatar(candidateId);
  const [src, setSrc] = useState<string | null>(null);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [view, setView] = useState<View>({ x: 0, y: 0, zoom: 1 });
  const [size, setSize] = useState(320);
  const [over, setOver] = useState(false);
  const [progress, setProgress] = useState(0);
  const viewportRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const drag = useRef<{ id: number; x: number; y: number }[]>([]);
  const pinch = useRef<number | null>(null);

  useEffect(() => {
    if (!open) {
      setSrc(null);
      setNatural(null);
      setProgress(0);
    }
  }, [open]);
  useEffect(() => () => void (src && URL.revokeObjectURL(src)), [src]);

  useLayoutEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const measure = () => setSize(el.clientWidth || 320);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [src]);

  const base = natural ? size / Math.min(natural.w, natural.h) : 1;

  // Keep the image covering the whole square.
  const clamp = useCallback(
    (v: View): View => {
      if (!natural) return v;
      const s = base * v.zoom;
      const w = natural.w * s;
      const h = natural.h * s;
      return {
        zoom: v.zoom,
        x: Math.min(0, Math.max(size - w, v.x)),
        y: Math.min(0, Math.max(size - h, v.y)),
      };
    },
    [natural, base, size],
  );

  const centered = useCallback(
    (zoom: number): View => {
      if (!natural) return { x: 0, y: 0, zoom };
      const s = base * zoom;
      return {
        zoom,
        x: (size - natural.w * s) / 2,
        y: (size - natural.h * s) / 2,
      };
    },
    [natural, base, size],
  );

  useEffect(() => {
    if (natural) setView(centered(1));
  }, [natural, size, centered]);

  const zoomTo = (zoom: number) =>
    setView((v) => {
      const z = Math.min(MAX_ZOOM, Math.max(1, zoom));
      const c = size / 2;
      const ratio = z / v.zoom;
      return clamp({
        zoom: z,
        x: c - (c - v.x) * ratio,
        y: c - (c - v.y) * ratio,
      });
    });

  const pick = (file: File | undefined) => {
    if (!file) return;
    if (!ACCEPTED.includes(file.type)) {
      toast.error("Please choose a JPG, PNG or WebP image.");
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error("That image is too large — please use one under 15 MB.");
      return;
    }
    setNatural(null);
    setSrc(URL.createObjectURL(file));
  };

  const onPointerDown = (e: ReactPointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current.push({ id: e.pointerId, x: e.clientX, y: e.clientY });
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    const pointers = drag.current;
    const p = pointers.find((q) => q.id === e.pointerId);
    if (!p) return;
    if (pointers.length === 2) {
      const other = pointers.find((q) => q.id !== e.pointerId)!;
      const dist = Math.hypot(e.clientX - other.x, e.clientY - other.y);
      if (pinch.current) zoomTo(view.zoom * (dist / pinch.current));
      pinch.current = dist;
    } else {
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      setView((v) => clamp({ ...v, x: v.x + dx, y: v.y + dy }));
    }
    p.x = e.clientX;
    p.y = e.clientY;
  };
  const onPointerUp = (e: ReactPointerEvent) => {
    drag.current = drag.current.filter((q) => q.id !== e.pointerId);
    pinch.current = null;
  };

  const exportImage = () =>
    new Promise<Blob>((resolve, reject) => {
      const img = imgRef.current;
      if (!img || !natural) return reject(new Error("No image"));
      const canvas = document.createElement("canvas");
      canvas.width = OUTPUT_SIZE;
      canvas.height = OUTPUT_SIZE;
      const ctx = canvas.getContext("2d")!;
      const r = OUTPUT_SIZE / size;
      const s = base * view.zoom;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(
        img,
        view.x * r,
        view.y * r,
        natural.w * s * r,
        natural.h * s * r,
      );
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("Export failed"))),
        "image/jpeg",
        0.9,
      );
    });

  const onSave = async () => {
    try {
      const image = await exportImage();
      await save.mutateAsync({ image, onProgress: setProgress });
      toast.success(`${candidateName}'s photo was updated.`);
      onOpenChange(false);
    } catch (error) {
      setProgress(0);
      toast.error(
        friendlyMessage(
          error,
          error instanceof Error ? error.message : "Couldn't update the photo.",
        ),
      );
    }
  };

  const s = base * view.zoom;

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !save.isPending && onOpenChange(o)}
    >
      <DialogContent style={{ maxWidth: 460 }}>
        <DialogHeader>
          <DialogTitle>Change profile photo</DialogTitle>
          <DialogDescription>
            {src
              ? "Drag to position, and zoom to frame the face. This replaces the photo everywhere, including the contestant's own dashboard."
              : `Choose a new photo for ${candidateName}.`}
          </DialogDescription>
        </DialogHeader>

        {!src ? (
          <Drop
            $over={over}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              pick(e.dataTransfer.files[0]);
            }}
          >
            <ImagePlus size={32} />
            <strong>Drop an image here, or tap to choose</strong>
            <span>JPG, PNG or WebP · up to 15 MB</span>
            <input
              type="file"
              accept={ACCEPTED.join(",")}
              onChange={(e) => pick(e.target.files?.[0])}
            />
          </Drop>
        ) : (
          <Editor>
            <Viewport
              ref={viewportRef}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onWheel={(e) => zoomTo(view.zoom * (e.deltaY < 0 ? 1.08 : 0.93))}
              aria-label="Photo framing area"
            >
              <img
                ref={imgRef}
                src={src}
                alt=""
                draggable={false}
                onLoad={(e) =>
                  setNatural({
                    w: e.currentTarget.naturalWidth,
                    h: e.currentTarget.naturalHeight,
                  })
                }
                style={
                  natural
                    ? {
                        width: natural.w,
                        height: natural.h,
                        transform: `translate(${view.x}px, ${view.y}px) scale(${s})`,
                      }
                    : { opacity: 0 }
                }
              />
            </Viewport>
            <Zoom>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label="Zoom out"
                onClick={() => zoomTo(view.zoom - 0.25)}
              >
                <Minus size={16} />
              </Button>
              <input
                type="range"
                min={1}
                max={MAX_ZOOM}
                step={0.01}
                value={view.zoom}
                aria-label="Zoom"
                onChange={(e) => zoomTo(Number(e.target.value))}
              />
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label="Zoom in"
                onClick={() => zoomTo(view.zoom + 0.25)}
              >
                <Plus size={16} />
              </Button>
            </Zoom>
            {currentPhoto && (
              <Compare>
                <img src={currentPhoto} alt="" />
                <span>Current photo — will be replaced</span>
              </Compare>
            )}
            {save.isPending && <Progress $value={progress} />}
          </Editor>
        )}

        <DialogFooter>
          {src && (
            <Button
              type="button"
              variant="outline"
              disabled={save.isPending}
              onClick={() => setSrc(null)}
            >
              <RefreshCw size={16} /> Choose another
            </Button>
          )}
          <Button
            type="button"
            disabled={!src || !natural || save.isPending}
            onClick={onSave}
          >
            <Upload size={16} />
            {save.isPending
              ? progress < 100
                ? `Uploading ${progress}%`
                : "Saving…"
              : "Save photo"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
