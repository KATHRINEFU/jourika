import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, MessageSquare } from "lucide-react";
import { useSubmitFeedback } from "@workspace/api-client-react";
import type { LanguageCode } from "@/lib/languages";

const LABELS: Record<"en" | "zh", {
  title: string;
  subtitle: string;
  messageLabel: string;
  messagePlaceholder: string;
  emailLabel: string;
  emailPlaceholder: string;
  cancel: string;
  submit: string;
  submitting: string;
  successTitle: string;
  successDesc: string;
  errorTitle: string;
  errorDesc: string;
}> = {
  en: {
    title: "Send us feedback",
    subtitle: "Tell us what's working, what's broken, or what you'd love to see next.",
    messageLabel: "Your feedback",
    messagePlaceholder: "I'd love to see…",
    emailLabel: "Email (optional)",
    emailPlaceholder: "you@example.com",
    cancel: "Cancel",
    submit: "Send feedback",
    submitting: "Sending…",
    successTitle: "Thanks!",
    successDesc: "We got your feedback.",
    errorTitle: "Couldn't send feedback",
    errorDesc: "Please try again in a moment.",
  },
  zh: {
    title: "发送反馈",
    subtitle: "告诉我们哪里好用、哪里有问题，或者你希望看到什么新功能。",
    messageLabel: "你的反馈",
    messagePlaceholder: "我希望…",
    emailLabel: "邮箱（可选）",
    emailPlaceholder: "you@example.com",
    cancel: "取消",
    submit: "发送反馈",
    submitting: "正在发送…",
    successTitle: "谢谢！",
    successDesc: "我们已经收到你的反馈。",
    errorTitle: "发送失败",
    errorDesc: "请稍后重试。",
  },
};

export function FeedbackDialog({
  open,
  language,
  onClose,
  onSuccess,
  onError,
}: {
  open: boolean;
  language: LanguageCode;
  onClose: () => void;
  onSuccess: (title: string, description: string) => void;
  onError: (title: string, description: string) => void;
}) {
  const labels = language === "zh" ? LABELS.zh : LABELS.en;
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");

  useEffect(() => {
    if (open) {
      setMessage("");
      setEmail("");
    }
  }, [open]);

  const mutation = useSubmitFeedback({
    mutation: {
      onSuccess: () => {
        onSuccess(labels.successTitle, labels.successDesc);
        onClose();
      },
      onError: (err) => {
        onError(labels.errorTitle, err?.message || labels.errorDesc);
      },
    },
  });

  const isPending = mutation.isPending;
  const canSubmit = message.trim().length > 0 && !isPending;

  const handleSubmit = () => {
    if (!canSubmit) return;
    mutation.mutate({
      data: {
        message: message.trim(),
        email: email.trim() || undefined,
        page: typeof window !== "undefined" ? window.location.pathname : undefined,
      },
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o && !isPending) onClose();
      }}
    >
      <DialogContent
        className="sm:max-w-md"
        data-testid="feedback-dialog"
        onInteractOutside={(e) => isPending && e.preventDefault()}
        onEscapeKeyDown={(e) => isPending && e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-primary" />
            {labels.title}
          </DialogTitle>
          <DialogDescription>{labels.subtitle}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <label className="text-sm font-medium" htmlFor="feedback-message">
              {labels.messageLabel}
            </label>
            <Textarea
              id="feedback-message"
              autoFocus
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={labels.messagePlaceholder}
              disabled={isPending}
              maxLength={4000}
              className="min-h-[140px] resize-y"
              data-testid="feedback-input-message"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium" htmlFor="feedback-email">
              {labels.emailLabel}
            </label>
            <Input
              id="feedback-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={labels.emailPlaceholder}
              disabled={isPending}
              maxLength={200}
              data-testid="feedback-input-email"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button
            variant="ghost"
            onClick={onClose}
            disabled={isPending}
            data-testid="feedback-cancel"
          >
            {labels.cancel}
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!canSubmit}
            data-testid="feedback-submit"
          >
            {isPending ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                {labels.submitting}
              </>
            ) : (
              labels.submit
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
