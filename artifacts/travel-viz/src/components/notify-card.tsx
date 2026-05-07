import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2, Mail, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSubscribeNotifyMe } from "@workspace/api-client-react";
import type { LanguageCode } from "@/lib/languages";

export type NotifyCardLabels = {
  title: string;
  subtitle: string;
  emailPlaceholder: string;
  notifyMe: string;
  submitting: string;
  continueWaiting: string;
  successTitle: string;
  successDesc: string;
  errorTitle: string;
  errorDesc: string;
  invalidEmail: string;
  dismiss: string;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function NotifyCard({
  open,
  language,
  labels,
  onClose,
  onSuccess,
  onError,
}: {
  open: boolean;
  language: LanguageCode;
  labels: NotifyCardLabels;
  onClose: () => void;
  onSuccess: (title: string, description: string) => void;
  onError: (title: string, description: string) => void;
}) {
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);

  // Reset whenever the card is re-shown so a previous attempt's input
  // doesn't leak into the next generation.
  useEffect(() => {
    if (open) {
      setEmail("");
      setTouched(false);
    }
  }, [open]);

  const mutation = useSubscribeNotifyMe({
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

  const trimmed = email.trim();
  const isValid = EMAIL_RE.test(trimmed);
  const isPending = mutation.isPending;
  const showError = touched && !isValid && trimmed.length > 0;

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    setTouched(true);
    if (!isValid || isPending) return;
    mutation.mutate({ data: { email: trimmed } });
  };

  const isRTL = language === "ar";

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="notify-card"
          initial={{ y: 120, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 120, opacity: 0 }}
          transition={{ type: "spring", stiffness: 320, damping: 32 }}
          className="fixed inset-x-0 bottom-0 z-40 px-3 pb-3 sm:px-6 sm:pb-6 pointer-events-none"
          dir={isRTL ? "rtl" : "ltr"}
          data-testid="notify-card"
        >
          <div className="mx-auto max-w-md pointer-events-auto">
            <form
              onSubmit={handleSubmit}
              className="relative rounded-2xl border border-border/60 bg-white/95 dark:bg-background/95 backdrop-blur shadow-2xl shadow-black/10 p-5 space-y-4"
            >
              <button
                type="button"
                onClick={onClose}
                disabled={isPending}
                aria-label={labels.dismiss}
                className="absolute top-3 end-3 inline-flex items-center justify-center w-7 h-7 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 disabled:opacity-50"
                data-testid="notify-card-close"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-start gap-3 pe-8">
                <div className="shrink-0 w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                  <Mail className="w-5 h-5 text-primary" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-serif font-semibold leading-tight">
                    {labels.title}
                  </h3>
                  <p className="text-sm text-muted-foreground leading-snug">
                    {labels.subtitle}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <Input
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoFocus
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onBlur={() => setTouched(true)}
                  placeholder={labels.emailPlaceholder}
                  disabled={isPending}
                  maxLength={200}
                  aria-invalid={showError || undefined}
                  className="h-11"
                  data-testid="notify-card-email"
                />
                {showError && (
                  <p className="text-xs text-destructive" data-testid="notify-card-email-error">
                    {labels.invalidEmail}
                  </p>
                )}
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={onClose}
                  disabled={isPending}
                  className="sm:w-auto"
                  data-testid="notify-card-continue"
                >
                  {labels.continueWaiting}
                </Button>
                <Button
                  type="submit"
                  disabled={!isValid || isPending}
                  className="sm:w-auto"
                  data-testid="notify-card-submit"
                >
                  {isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 me-2 animate-spin" />
                      {labels.submitting}
                    </>
                  ) : (
                    <>
                      {labels.notifyMe}
                      <Sparkles className="w-4 h-4 ms-1.5" />
                    </>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
