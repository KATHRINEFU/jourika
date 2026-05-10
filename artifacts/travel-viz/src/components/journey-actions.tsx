import { useEffect, useRef, useState } from "react";
import { Share2, MoreHorizontal, Pencil, RotateCcw, Trash2, Loader2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

export function InlineTitle({
  value,
  isEditing,
  onSave,
  onCancel,
  placeholder,
  className,
  inputClassName,
  testId,
}: {
  value: string;
  isEditing: boolean;
  onSave: (next: string) => void;
  onCancel: () => void;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  testId?: string;
}) {
  const [local, setLocal] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isEditing) {
      setLocal(value);
      requestAnimationFrame(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      });
    }
  }, [isEditing, value]);

  if (!isEditing) {
    return (
      <span className={className} data-testid={testId}>
        {value || placeholder || ""}
      </span>
    );
  }

  const commit = () => {
    const trimmed = local.trim();
    if (!trimmed || trimmed === value) {
      onCancel();
    } else {
      onSave(trimmed);
    }
  };

  return (
    <input
      ref={inputRef}
      type="text"
      value={local}
      maxLength={120}
      placeholder={placeholder}
      data-testid={testId}
      onChange={(e) => setLocal(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          commit();
        } else if (e.key === "Escape") {
          e.preventDefault();
          onCancel();
        }
      }}
      onBlur={commit}
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      className={`bg-background border border-input rounded px-1.5 py-0.5 outline-none focus:ring-2 focus:ring-primary/40 min-w-0 ${inputClassName ?? ""} ${className ?? ""}`}
    />
  );
}

export type JourneyActionLabels = {
  share: string;
  shareToX: string;
  shareToThreads: string;
  shareToInstagram: string;
  shareToWeChat: string;
  shareLinkCopied: string;
  weChatLinkCopied: string;
  more: string;
  rename: string;
  reuse: string;
  delete: string;
};

function downloadImage(base64: string, filename: string) {
  const a = document.createElement("a");
  a.href = `data:image/png;base64,${base64}`;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function openCompose(url: string) {
  // Open in a new browser tab (not a popup window). Omitting the size
  // features makes the browser respect the user's tab-vs-window preference
  // and pop-up blockers are far less aggressive about plain `_blank` links.
  window.open(url, "_blank", "noopener,noreferrer");
}

function XIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" />
    </svg>
  );
}

function ThreadsIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12.18 21.5h-.04C5.62 21.46 3 17.43 3 12.04 3 6.61 5.66 2.59 12.13 2.55h.05c2.43 0 4.45.65 5.86 1.88 1.39 1.21 2.16 2.91 2.31 5.06l-1.93.16c-.27-3.18-2.06-5.16-6.24-5.18C7.83 4.47 5.04 7.34 5.01 12.05 4.97 16.59 7.5 19.5 12.16 19.55c4.06.03 6.32-1.87 6.32-3.97 0-1.16-.62-2.06-1.79-2.66-.41 1.92-1.97 3.42-4.41 3.42-2.15 0-3.99-1.34-3.99-3.36 0-1.78 1.49-3.32 3.91-3.32.63 0 1.23.07 1.79.21-.13-1.41-1.04-2.27-2.5-2.27-1.11 0-1.84.4-2.49 1.31l-1.59-1.07c.97-1.41 2.4-2.18 4.06-2.18 2.92 0 4.67 1.87 4.67 4.78v.18c1.99.86 3.27 2.49 3.27 4.65 0 3.36-3.27 5.97-7.23 5.93Zm.07-7.95c-1.31 0-2.13.67-2.13 1.5 0 .76.74 1.4 2.05 1.4 1.51 0 2.55-.91 2.81-2.49a6.4 6.4 0 0 0-1.84-.42 6 6 0 0 0-.89-.06Z" />
    </svg>
  );
}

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
  // Two overlapping speech bubbles — the standard WeChat glyph silhouette.
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M9.4 3C5.32 3 2 5.83 2 9.32c0 1.97 1.07 3.73 2.75 4.9l-.69 2.07 2.42-1.21c.86.24 1.78.38 2.74.4l-.07-.18a4.6 4.6 0 0 1-.27-1.55c0-3.04 2.93-5.5 6.55-5.5.2 0 .4.01.6.03C15.42 5.27 12.66 3 9.4 3Zm-2.7 3.6a.95.95 0 1 1 0 1.9.95.95 0 0 1 0-1.9Zm5.4 0a.95.95 0 1 1 0 1.9.95.95 0 0 1 0-1.9Zm3.32 3.69c-3.06 0-5.54 2.07-5.54 4.62 0 2.55 2.48 4.61 5.54 4.61.69 0 1.35-.1 1.97-.29l1.96 1-.55-1.66c1.39-.96 2.27-2.41 2.27-4.04 0-2.55-2.59-4.24-5.65-4.24Zm-1.86 2.92a.78.78 0 1 1 0 1.56.78.78 0 0 1 0-1.56Zm3.7 0a.78.78 0 1 1 0 1.56.78.78 0 0 1 0-1.56Z" />
    </svg>
  );
}

const buttonClass =
  "inline-flex items-center justify-center w-8 h-8 rounded-full bg-gray-700/85 text-white shadow-md hover:bg-gray-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-400 transition-colors disabled:opacity-50";

export function ShareMenu({
  imageBase64,
  filename,
  shareText,
  shareUrl,
  labels,
  onToast,
  testIdPrefix,
  open,
  onOpenChange,
}: {
  imageBase64: string;
  filename: string;
  shareText: string;
  // Public URL of an HTML page that exposes og:image meta tags pointing
  // at the generated map. We pass this as `&url=` to X / Threads so their
  // crawlers can render a "summary_large_image" card with the map inline
  // — web intents have no way to attach a raw image, this is the only
  // workaround. When undefined (e.g. ephemeral results not yet persisted)
  // we omit the url param and the post is text-only.
  shareUrl?: string;
  labels: JourneyActionLabels;
  onToast: (msg: { title: string; description?: string }) => void;
  testIdPrefix: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const handleShare = (platform: "x" | "threads" | "instagram" | "wechat") => {
    // We deliberately do NOT use the Web Share API here even when it's
    // available — on macOS desktop it pops the native share sheet instead
    // of going straight to X, which the user found confusing. Going
    // straight to the X / Threads compose tab is more predictable. The
    // image attaches via og:image on shareUrl (see prop comment above).
    const text = encodeURIComponent(shareText);
    const urlParam = shareUrl ? `&url=${encodeURIComponent(shareUrl)}` : "";
    if (platform === "x") {
      openCompose(`https://x.com/intent/post?text=${text}${urlParam}`);
    } else if (platform === "threads") {
      openCompose(`https://www.threads.net/intent/post?text=${text}${urlParam}`);
    } else if (platform === "instagram") {
      // Instagram has no public web compose URL. Best we can do on web
      // is open instagram.com and copy the share link to the clipboard
      // so the user can paste it (in a DM, bio, story sticker, etc.) —
      // no forced download.
      if (shareUrl && navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(shareUrl).catch(() => {
          /* clipboard blocked — silently ignore, user still gets the IG tab */
        });
      }
      openCompose("https://www.instagram.com/");
      onToast({ title: labels.share, description: labels.shareLinkCopied });
    } else {
      // WeChat is app-only — no public web compose endpoint and no
      // intent URL works reliably from a browser. Best web UX is to
      // copy the share link so the user can paste it into a chat,
      // Moments post, or scan-to-share QR. We deliberately don't open
      // weixin.qq.com because that just shows the marketing site.
      if (shareUrl && navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(shareUrl).catch(() => {
          /* clipboard blocked — fall through with the toast anyway */
        });
      }
      onToast({ title: labels.share, description: labels.weChatLinkCopied });
    }
  };

  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={labels.share}
          title={labels.share}
          data-testid={`${testIdPrefix}-share`}
          onClick={(e) => {
            e.stopPropagation();
          }}
          className={buttonClass}
        >
          <Share2 className="w-4 h-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
        <DropdownMenuItem onSelect={() => handleShare("x")} data-testid={`${testIdPrefix}-share-x`}>
          <XIcon className="w-4 h-4 mr-2" /> {labels.shareToX}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => handleShare("threads")} data-testid={`${testIdPrefix}-share-threads`}>
          <ThreadsIcon className="w-4 h-4 mr-2" /> {labels.shareToThreads}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => handleShare("instagram")} data-testid={`${testIdPrefix}-share-instagram`}>
          <InstagramIcon className="w-4 h-4 mr-2" /> {labels.shareToInstagram}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => handleShare("wechat")} data-testid={`${testIdPrefix}-share-wechat`}>
          <WeChatIcon className="w-4 h-4 mr-2" /> {labels.shareToWeChat}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function ActionsMenu({
  labels,
  onRename,
  onReuse,
  onDelete,
  isBusy,
  testIdPrefix,
  open,
  onOpenChange,
}: {
  labels: JourneyActionLabels;
  onRename: () => void;
  onReuse: () => void;
  onDelete: () => void;
  isBusy?: boolean;
  testIdPrefix: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  // When the user picks "Rename", we hand focus to the inline title input.
  // Radix's default behavior is to restore focus to the trigger button on
  // close, which would immediately steal focus from the input and trigger
  // its onBlur (collapsing the editor again). We suppress that for rename.
  const suppressNextAutoFocus = useRef(false);
  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={labels.more}
          title={labels.more}
          data-testid={`${testIdPrefix}-more`}
          disabled={isBusy}
          onClick={(e) => {
            e.stopPropagation();
          }}
          className={buttonClass}
        >
          {isBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <MoreHorizontal className="w-4 h-4" />}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        onClick={(e) => e.stopPropagation()}
        onCloseAutoFocus={(e) => {
          if (suppressNextAutoFocus.current) {
            e.preventDefault();
            suppressNextAutoFocus.current = false;
          }
        }}
      >
        <DropdownMenuItem
          onSelect={() => {
            suppressNextAutoFocus.current = true;
            onRename();
          }}
          data-testid={`${testIdPrefix}-rename`}
        >
          <Pencil className="w-4 h-4 mr-2" /> {labels.rename}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onReuse} data-testid={`${testIdPrefix}-reuse`}>
          <RotateCcw className="w-4 h-4 mr-2" /> {labels.reuse}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={onDelete}
          className="text-destructive focus:text-destructive"
          data-testid={`${testIdPrefix}-delete`}
        >
          <Trash2 className="w-4 h-4 mr-2" /> {labels.delete}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
