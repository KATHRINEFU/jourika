import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Download, X, Share2, Loader2 } from "lucide-react";
import { generateSocialVariant, downloadDataUrl } from "@/lib/image-variants";

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </svg>
  );
}

function WeChatIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M9.4 3C5.32 3 2 5.83 2 9.32c0 1.97 1.07 3.73 2.75 4.9l-.69 2.07 2.42-1.21c.86.24 1.78.38 2.74.4l-.07-.18a4.6 4.6 0 0 1-.27-1.55c0-3.04 2.93-5.5 6.55-5.5.2 0 .4.01.6.03C15.42 5.27 12.66 3 9.4 3Zm-2.7 3.6a.95.95 0 1 1 0 1.9.95.95 0 0 1 0-1.9Zm5.4 0a.95.95 0 1 1 0 1.9.95.95 0 0 1 0-1.9Zm3.32 3.69c-3.06 0-5.54 2.07-5.54 4.62 0 2.55 2.48 4.61 5.54 4.61.69 0 1.35-.1 1.97-.29l1.96 1-.55-1.66c1.39-.96 2.27-2.41 2.27-4.04 0-2.55-2.59-4.24-5.65-4.24Zm-1.86 2.92a.78.78 0 1 1 0 1.56.78.78 0 0 1 0-1.56Zm3.7 0a.78.78 0 1 1 0 1.56.78.78 0 0 1 0-1.56Z" />
    </svg>
  );
}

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
  shareToWeChat: string;
  save: string;
  close: string;
  variantSharedTitle: string;
  variantSavedTitle: string;
  variantSavedDesc: string;
  variantFailedTitle: string;
  linkCopiedTitle: string;
  instagramLinkCopiedDesc: string;
  weChatLinkCopiedDesc: string;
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
  const [busyVariant, setBusyVariant] = useState<"story" | "post" | "wechat" | null>(null);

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

  // The Web Share API is exposed on macOS Safari/Chrome too, and
  // `canShare({ files })` returns true there — which means our previous
  // file-share path was popping the native macOS share sheet instead of
  // doing the Instagram/WeChat fallback the user expects on desktop.
  // Only let native share win when we're confident this is a mobile
  // device (touch primary input + no hover). Matches the Web Share
  // gotcha noted in replit.md.
  const isMobileDevice = (): boolean => {
    if (typeof window === "undefined" || !window.matchMedia) return false;
    return window.matchMedia("(hover: none) and (pointer: coarse)").matches;
  };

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
        isMobileDevice() &&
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
          // copying / opening Instagram (they didn't ask for it). Any other
          // error falls through to the desktop path below.
          if (err instanceof DOMException && err.name === "AbortError") return;
        }
      }

      // Desktop fallback: copy the share link and open Instagram so the user
      // can paste it (in a DM, story sticker, bio, etc). Mirrors the home
      // ShareMenu Instagram behavior — no forced file download.
      if (shareUrl && navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(shareUrl);
        } catch {
          /* clipboard blocked — silently ignore, user still gets the IG tab */
        }
      }
      window.open("https://www.instagram.com/", "_blank", "noopener,noreferrer");
      onToast({ title: labels.linkCopiedTitle, description: labels.instagramLinkCopiedDesc });
    } catch {
      onToast({ variant: "destructive", title: labels.variantFailedTitle });
    } finally {
      setBusyVariant(null);
    }
  };

  const handleShareWeChat = async () => {
    if (busyVariant) return;
    // Try the native share sheet on mobile so the user can pick the WeChat
    // app and attach the image directly. WeChat has no public web compose
    // endpoint, so on desktop we fall back to copying the share link.
    setBusyVariant("wechat");
    try {
      const nav = navigator as Navigator & {
        canShare?: (data: ShareData) => boolean;
      };
      try {
        const file = await dataUrlToFile(`data:image/png;base64,${imageBase64}`, filename);
        const canShareFile =
          isMobileDevice() &&
          typeof nav.share === "function" &&
          typeof nav.canShare === "function" &&
          nav.canShare({ files: [file] });
        if (canShareFile) {
          try {
            await nav.share({ files: [file] });
            onToast({ title: labels.variantSharedTitle });
            return;
          } catch (err) {
            if (err instanceof DOMException && err.name === "AbortError") return;
          }
        }
      } catch {
        /* fall through to clipboard fallback */
      }

      if (shareUrl && navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(shareUrl);
        } catch {
          /* clipboard blocked — still show the toast so the user sees guidance */
        }
      }
      onToast({ title: labels.linkCopiedTitle, description: labels.weChatLinkCopiedDesc });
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
                  icon: <InstagramIcon className="w-4 h-4" />,
                  onClick: () => handleVariant("story"),
                  testId: "button-reveal-story",
                },
                {
                  key: "wechat" as const,
                  label: labels.shareToWeChat,
                  icon: <WeChatIcon className="w-4 h-4" />,
                  onClick: handleShareWeChat,
                  testId: "button-reveal-wechat",
                },
                {
                  key: "save" as const,
                  label: labels.save,
                  icon: <Download className="w-4 h-4" />,
                  onClick: handleSave,
                  testId: "button-reveal-save",
                },
              ].map((btn, i) => {
                const busy =
                  (btn.key === "story" && busyVariant === "story") ||
                  (btn.key === "wechat" && busyVariant === "wechat");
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
