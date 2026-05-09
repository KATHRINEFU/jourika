import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Download, X, Share2, Loader2 } from "lucide-react";
import { generateSocialVariant, downloadDataUrl } from "@/lib/image-variants";

async function dataUrlToFile(dataUrl: string, filename: string): Promise<File> {
  // Smallest reliable way to get a File out of a canvas-produced data URL:
  // fetch() handles base64 decoding and gives us back a Blob with the
  // correct MIME, then we wrap it as a File so navigator.share treats it
  // as an attachment rather than text.
  const blob = await (await fetch(dataUrl)).blob();
  return new File([blob], filename, { type: blob.type || "image/png" });
}

export type RevealLabels = {
  headline: string;
  subhead: string;
  shareOnX: string;
  shareStory: string;
  save: string;
  close: string;
  variantSharedTitle: string;
  variantSavedTitle: string;
  variantSavedDesc: string;
  variantFailedTitle: string;
};

type Props = {
  open: boolean;
  imageBase64: string;
  filename: string;
  /**
   * Public share URL (HTML page exposing og:image) so X can render an
   * inline image card. Optional — when absent, the X intent posts text only.
   */
  shareUrl?: string;
  /** Pre-built post text for X. Falls back to the headline. */
  shareText?: string;
  labels: RevealLabels;
  onClose: () => void;
  onToast: (msg: { title: string; description?: string; variant?: "default" | "destructive" }) => void;
};

// Tiny deterministic-ish particle layout — placed around the edges of the
// image (avoiding the center) per the spec. Coordinates are percentages of
// the modal viewport.
const SPARKLES = [
  { x: 12, y: 18, size: 14, delay: 0.1, dur: 1.6 },
  { x: 86, y: 22, size: 10, delay: 0.35, dur: 1.4 },
  { x: 9, y: 52, size: 8, delay: 0.6, dur: 1.5 },
  { x: 92, y: 58, size: 16, delay: 0.2, dur: 1.8 },
  { x: 22, y: 88, size: 10, delay: 0.5, dur: 1.4 },
  { x: 78, y: 86, size: 12, delay: 0.7, dur: 1.5 },
  { x: 50, y: 8, size: 9, delay: 0.4, dur: 1.6 },
  { x: 50, y: 94, size: 9, delay: 0.55, dur: 1.6 },
  { x: 18, y: 36, size: 6, delay: 0.8, dur: 1.3 },
  { x: 84, y: 40, size: 7, delay: 0.9, dur: 1.4 },
  { x: 30, y: 70, size: 6, delay: 1.0, dur: 1.3 },
  { x: 70, y: 72, size: 8, delay: 1.05, dur: 1.4 },
];

function Sparkle({ size }: { size: number }) {
  // Four-pointed star — classic "magic dust" look.
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <radialGradient id={`sparkle-${size}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff" stopOpacity="1" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path
        d="M12 0 L13.6 10.4 L24 12 L13.6 13.6 L12 24 L10.4 13.6 L0 12 L10.4 10.4 Z"
        fill={`url(#sparkle-${size})`}
      />
    </svg>
  );
}

function XIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" />
    </svg>
  );
}

export function RevealScreen({
  open,
  imageBase64,
  filename,
  shareUrl,
  shareText,
  labels,
  onClose,
  onToast,
}: Props) {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [busyVariant, setBusyVariant] = useState<"story" | "post" | null>(null);

  // Preload the image so the reveal animation doesn't fight with decoding.
  useEffect(() => {
    if (!open) {
      setImageLoaded(false);
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (!cancelled) setImageLoaded(true);
    };
    img.src = `data:image/png;base64,${imageBase64}`;
    return () => {
      cancelled = true;
      img.onload = null;
    };
  }, [open, imageBase64]);

  // Esc to dismiss.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    // Lock body scroll while the reveal is up.
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  const sparkles = useMemo(() => SPARKLES, []);

  const handleVariant = async (kind: "story" | "post") => {
    if (busyVariant) return;
    setBusyVariant(kind);
    try {
      const dataUrl = await generateSocialVariant(imageBase64, kind);
      const baseName = filename.replace(/\.png$/i, "");
      const variantName = `${baseName}-${kind}.png`;

      // Prefer the native share sheet on devices that support sharing files
      // (modern iOS/Android browsers). That lets the user pick Instagram →
      // Story directly instead of having to first save the file and then
      // re-upload it. We deliberately gate on `canShare({ files })` rather
      // than just `navigator.share` because desktop Safari/Chrome expose
      // `share` for text/url but not for image files, and on desktop the
      // sheet is also a worse UX (per the Web Share gotcha in replit.md).
      const file = await dataUrlToFile(dataUrl, variantName);
      const nav = navigator as Navigator & {
        canShare?: (data: ShareData) => boolean;
      };
      const canShareFile =
        typeof nav.share === "function" &&
        typeof nav.canShare === "function" &&
        nav.canShare({ files: [file] });

      if (canShareFile) {
        try {
          await nav.share({ files: [file] });
          onToast({ title: labels.variantSharedTitle });
          return;
        } catch (err) {
          // User dismissed the sheet — silently bail without falling back to
          // a download (they didn't ask for one). Any other error falls
          // through to the download path below.
          if (err instanceof DOMException && err.name === "AbortError") return;
        }
      }

      downloadDataUrl(dataUrl, variantName);
      onToast({ title: labels.variantSavedTitle, description: labels.variantSavedDesc });
    } catch {
      onToast({ variant: "destructive", title: labels.variantFailedTitle });
    } finally {
      setBusyVariant(null);
    }
  };

  const handleSave = () => {
    downloadDataUrl(`data:image/png;base64,${imageBase64}`, filename);
  };

  const handleShareX = () => {
    const text = encodeURIComponent(shareText || labels.headline);
    const urlParam = shareUrl ? `&url=${encodeURIComponent(shareUrl)}` : "";
    window.open(
      `https://x.com/intent/post?text=${text}${urlParam}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="reveal-root"
          className="fixed inset-0 z-[100] flex items-center justify-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35 }}
          data-testid="reveal-screen"
          role="dialog"
          aria-modal="true"
          aria-label={labels.headline}
        >
          {/* Dark gradient background + blur + vignette */}
          <div
            className="absolute inset-0 backdrop-blur-2xl"
            style={{
              background:
                "radial-gradient(ellipse at center, rgba(26,26,36,0.92) 0%, rgba(11,11,15,0.98) 75%), linear-gradient(180deg, #0B0B0F 0%, #1A1A24 100%)",
            }}
            onClick={onClose}
          />
          {/* Vignette */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                "radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.45) 100%)",
            }}
          />

          {/* Close (X) */}
          <button
            type="button"
            onClick={onClose}
            aria-label={labels.close}
            data-testid="button-close-reveal"
            className="absolute top-6 right-6 z-10 inline-flex items-center justify-center w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white backdrop-blur-md transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Sparkles — placed around the edges, played once. */}
          <div className="absolute inset-0 pointer-events-none">
            {sparkles.map((s, i) => (
              <motion.div
                key={i}
                className="absolute"
                style={{
                  left: `${s.x}%`,
                  top: `${s.y}%`,
                  transform: "translate(-50%, -50%)",
                  filter: "drop-shadow(0 0 6px rgba(255,255,255,0.6))",
                }}
                initial={{ opacity: 0, scale: 0.4, rotate: 0 }}
                animate={{ opacity: [0, 0.35, 0], scale: [0.4, 1, 0.6], rotate: 90 }}
                transition={{
                  delay: 0.3 + s.delay,
                  duration: s.dur,
                  ease: "easeInOut",
                  repeat: 1,
                  repeatType: "reverse",
                }}
              >
                <Sparkle size={s.size} />
              </motion.div>
            ))}
          </div>

          {/* Image — the hero. */}
          <div className="relative z-[1] flex flex-col items-center px-6 py-10 max-w-[min(90vw,820px)]">
            <motion.button
              type="button"
              onClick={(e) => e.stopPropagation()}
              whileTap={{ scale: 1.03 }}
              transition={{ type: "spring", stiffness: 320, damping: 22 }}
              className="block rounded-3xl overflow-hidden bg-black/40"
              style={{
                boxShadow: "0 30px 80px -20px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,255,255,0.05)",
              }}
              data-testid="reveal-image-button"
            >
              <motion.img
                src={`data:image/png;base64,${imageBase64}`}
                alt={labels.headline}
                className="block max-h-[60vh] w-auto object-contain"
                initial={{ opacity: 0, scale: 0.92, filter: "blur(8px)" }}
                animate={
                  imageLoaded
                    ? { opacity: 1, scale: 1, filter: "blur(0px)" }
                    : { opacity: 0, scale: 0.92, filter: "blur(8px)" }
                }
                transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                data-testid="img-reveal"
              />
            </motion.button>

            {/* Emotional hook */}
            <motion.div
              className="mt-8 text-center"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.9, duration: 0.4, ease: "easeOut" }}
            >
              <h2 className="text-white text-3xl md:text-4xl font-serif font-medium tracking-tight">
                {labels.headline}
              </h2>
              <p className="mt-2 text-white/70 text-base md:text-lg">{labels.subhead}</p>
            </motion.div>

            {/* Action buttons — staggered slide-up, glassmorphism */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              {[
                {
                  key: "x" as const,
                  label: labels.shareOnX,
                  icon: <XIcon className="w-4 h-4" />,
                  onClick: handleShareX,
                  testId: "button-reveal-x",
                  primary: true,
                },
                {
                  key: "story" as const,
                  label: labels.shareStory,
                  icon: <Share2 className="w-4 h-4" />,
                  onClick: () => handleVariant("story"),
                  testId: "button-reveal-story",
                },
                {
                  key: "save" as const,
                  label: labels.save,
                  icon: <Download className="w-4 h-4" />,
                  onClick: handleSave,
                  testId: "button-reveal-save",
                },
              ].map((btn, i) => {
                const busy = btn.key === "story" && busyVariant === "story";
                return (
                  <motion.button
                    key={btn.key}
                    type="button"
                    onClick={btn.onClick}
                    disabled={!!busyVariant}
                    data-testid={btn.testId}
                    initial={{ opacity: 0, y: 40 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 1.1 + i * 0.08, duration: 0.4, ease: "easeOut" }}
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.97 }}
                    className={
                      "inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-medium backdrop-blur-md border transition-colors disabled:opacity-60 disabled:cursor-not-allowed " +
                      (btn.primary
                        ? "bg-white text-gray-900 border-white/40 hover:bg-white/90"
                        : "bg-white/10 text-white border-white/15 hover:bg-white/20")
                    }
                  >
                    {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : btn.icon}
                    {btn.label}
                  </motion.button>
                );
              })}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
