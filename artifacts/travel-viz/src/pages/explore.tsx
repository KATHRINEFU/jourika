import { useEffect, useState } from "react";
import { Link } from "wouter";
import { useGetExploreStyles, getGetExploreStylesQueryKey } from "@workspace/api-client-react";
import type { ExploreStyle } from "@workspace/api-client-react";
import { ArrowLeft, ArrowRight, Compass, Copy, Check, ExternalLink, Heart, Repeat2, RefreshCw, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { EvidenceBadge, StyleEvidence } from "@/components/style-evidence";

const TITLE = "Explore travel map styles | Jourika";
const DESC = "Discover illustrated travel-map styles adapted from X posts and admin-approved prompts.";

function fmt(iso: string | null | undefined) {
  if (!iso) return null;
  const d = new Date(iso);
  return isNaN(d.getTime()) ? null : d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

function CopyBtn({ text, id }: { text: string; id: string }) {
  const [done, setDone] = useState(false);
  const { toast } = useToast();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
      setTimeout(() => setDone(false), 2000);
    } catch {
      toast({ title: "Couldn't copy", description: "Select the prompt text and copy manually.", variant: "destructive" });
    }
  };
  return (
    <Button size="sm" onClick={copy} data-testid={`button-copy-prompt-${id}`}>
      {done ? <Check className="w-4 h-4 mr-1.5" /> : <Copy className="w-4 h-4 mr-1.5" />}
      <span aria-live="polite">{done ? "Copied" : "Copy adapted prompt"}</span>
    </Button>
  );
}

function Pane({ label, src, alt, href, external, id, fallbackHref }: { label: string; src?: string; alt: string; href: string; external?: boolean; id: string; fallbackHref: string }) {
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const img = src && !failed ? (
    <img key={attempt} src={attempt ? `${src}${src.includes("?") ? "&" : "?"}r=${attempt}` : src} alt={alt} loading="lazy" onError={() => setFailed(true)}
      className="w-full h-full object-contain" data-testid={`img-${id}`} />
  ) : null;
  const cls = "flex items-center justify-center aspect-[4/5] p-2 bg-[hsl(36_30%_92%)]";
  return (
    <figure className="flex flex-col bg-card">
      <figcaption className="px-2 py-1.5 text-[10px] uppercase tracking-widest font-medium text-secondary" data-testid={`label-${id}`}>{label}</figcaption>
      {img ? (
        external
          ? <a href={href} target="_blank" rel="noopener noreferrer" className={cls} aria-label={`${label}: open source post`} data-testid={`link-${id}`}>{img}</a>
          : <Link href={href} className={cls} aria-label={`${label}: use this style`} data-testid={`link-${id}`}>{img}</Link>
      ) : (
          <div className={`${cls} flex-col gap-2 text-center text-xs text-muted-foreground`} role="alert" data-testid={`error-${id}`}>
          <AlertTriangle className="w-5 h-5 text-primary" />
          <span>{src ? "Image failed to load" : "Image unavailable"}</span>
          <div className="flex gap-3">
            {src && <button type="button" className="text-primary underline" onClick={() => { setFailed(false); setAttempt((a) => a + 1); }} data-testid={`button-retry-${id}`}>Retry</button>}
              {external
                ? <a href={fallbackHref} target="_blank" rel="noopener noreferrer" className="text-primary underline" data-testid={`link-fallback-${id}`}>View on X</a>
                : <Link href={fallbackHref} className="text-primary underline" data-testid={`link-fallback-${id}`}>Use this style</Link>}
          </div>
        </div>
      )}
    </figure>
  );
}

function StyleCard({ s, i }: { s: ExploreStyle; i: number }) {
  const useHref = `/?style=${encodeURIComponent(s.id)}`;
  return (
    <article
      className="group flex flex-col rounded-2xl overflow-hidden border border-border bg-card shadow-sm animate-in fade-in slide-in-from-bottom-4 duration-700 fill-mode-both"
      style={{ animationDelay: `${i * 120}ms` }}
      data-testid={`card-style-${s.id}`}
    >
      <div className={`grid ${s.origin === "x" && s.originalImageUrl ? "grid-cols-2" : "grid-cols-1"} gap-px bg-border`}>
        {s.origin === "x" && s.originalImageUrl && s.sourceUrl && (
          <Pane label="Original on X" src={s.originalImageUrl} alt={`Original artwork posted by ${s.author ?? "a creator"} on X`} href={s.sourceUrl} external id={`original-${s.id}`} fallbackHref={s.sourceUrl} />
        )}
        <Pane label="Generated itinerary" src={s.imageUrl} alt={`Generated itinerary map in the style: ${s.title}`} href={useHref} id={`sample-${s.id}`} fallbackHref={useHref} />
      </div>
      <div className="p-4 flex flex-col gap-3 flex-1">
        <div>
          <p className="text-xs uppercase tracking-widest text-primary font-medium" data-testid={`badge-origin-${s.id}`}>
            {s.origin === "x" ? "X original · Generated adaptation" : "Admin-approved prompt · Generated map"}
          </p>
          <div className="mt-2">
            {s.evidence ? <EvidenceBadge evidence={s.evidence} /> : <span className="text-xs text-muted-foreground">Experimental adaptation · style not verified</span>}
          </div>
          <h2 className="text-xl mt-1" data-testid={`text-title-${s.id}`}><Link href={useHref} className="hover:text-primary" data-testid={`link-title-${s.id}`}>{s.title}</Link></h2>
          <p className="text-sm text-muted-foreground mt-2 line-clamp-2">{s.description}</p>
        </div>
        <div>
          <Link href={useHref} className="inline-flex items-center gap-1.5 rounded-md bg-primary text-primary-foreground px-4 py-2 text-sm font-medium hover:opacity-90" data-testid={`link-use-style-${s.id}`}>Use this style <ArrowRight className="w-4 h-4" /></Link>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          {s.sourceUrl && <a href={s.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-secondary font-medium underline-offset-4 hover:underline" data-testid={`link-source-${s.id}`}>
            {s.author || "Source"} on X <ExternalLink className="w-3.5 h-3.5" />
          </a>}
          {s.sourceUrl && <span className="inline-flex items-center gap-1 text-muted-foreground" aria-label={`${s.likes} likes`}><Heart className="w-3.5 h-3.5" />{s.likes.toLocaleString()}</span>}
          {s.sourceUrl && <span className="inline-flex items-center gap-1 text-muted-foreground" aria-label={`${s.reposts} reposts`}><Repeat2 className="w-3.5 h-3.5" />{s.reposts.toLocaleString()}</span>}
        </div>
        {s.evidence && <StyleEvidence evidence={s.evidence} />}
        <details className="rounded-lg bg-accent/60 p-3 text-sm">
          <summary className="cursor-pointer font-medium">{s.origin === "x" ? "Original prompt from X" : "Original admin-entered prompt"}</summary>
          <p className="mt-2 whitespace-pre-wrap text-muted-foreground" data-testid={`text-original-${s.id}`}>{s.originalPrompt}</p>
          {s.promptSourceUrl && <a href={s.promptSourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 mt-2 text-primary underline">Read the original X post <ExternalLink className="w-3 h-3" /></a>}
        </details>
        <details className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm" data-testid={`details-adapted-${s.id}`}>
          <summary className="cursor-pointer font-medium text-primary">Adapted prompt</summary>
          <div className="mt-2">
          <p className="whitespace-pre-wrap" data-testid={`text-adapted-${s.id}`}>{s.adaptedPrompt}</p>
          <div className="mt-3"><CopyBtn text={s.adaptedPrompt} id={s.id} /></div>
          </div>
        </details>
        {s.adaptationNotes && (
          <details className="rounded-lg bg-accent/60 p-3 text-sm" data-testid={`details-notes-${s.id}`}>
            <summary className="cursor-pointer font-medium">Adaptation notes</summary>
            <p className="mt-2 whitespace-pre-wrap text-muted-foreground" data-testid={`text-notes-${s.id}`}>{s.adaptationNotes}</p>
          </details>
        )}
        <details className="rounded-lg bg-accent/60 p-3 text-sm">
          <summary className="cursor-pointer font-medium">Example itinerary</summary>
          <p className="mt-2 whitespace-pre-wrap text-muted-foreground" data-testid={`text-itinerary-${s.id}`}>{s.sampleItinerary}</p>
        </details>
        <p className="text-xs text-muted-foreground mt-auto">Found {fmt(s.discoveredAt) ?? "recently"}</p>
      </div>
    </article>
  );
}

export default function Explore() {
  useEffect(() => {
    const prevTitle = document.title;
    let meta = document.querySelector('meta[name="description"]') as HTMLMetaElement | null;
    const created = !meta;
    if (!meta) { meta = document.createElement("meta"); meta.name = "description"; document.head.appendChild(meta); }
    const prevDesc = meta.content;
    document.title = TITLE;
    meta.content = DESC;
    return () => {
      document.title = prevTitle;
      if (created) meta!.remove(); else meta!.content = prevDesc;
    };
  }, []);

  const { data, isLoading, isError, refetch, isFetching } = useGetExploreStyles({
    query: {
      queryKey: getGetExploreStylesQueryKey(),
      staleTime: 60_000,
      refetchOnMount: true,
      refetchInterval: (q) => (q.state.data?.status === "running" ? 15_000 : 60_000),
    },
  });

  const styles = (data?.styles ?? []).filter((style) => style.origin === "x" || style.origin === "prompt");
  const running = data?.status === "running";
  // Daily research status is separate from the full saved comparison gallery.
  const problem = isError || (styles.length === 0 && (data?.status === "error" || data?.status === "partial"));
  const next = fmt(data?.nextRefreshAt);

  return (
    <div className="min-h-[100dvh] bg-background pb-20">
      <header className="border-b border-border/40 bg-background/80 backdrop-blur-md sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2 text-sm font-medium hover:text-primary transition-colors" data-testid="link-back-home">
            <ArrowLeft className="w-4 h-4" /> Back to generator
          </Link>
          <span className="inline-flex items-center gap-1.5 font-serif text-lg"><Compass className="w-5 h-5 text-primary" />Jourika</span>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4">
        <section className="py-8 md:py-10">
          <p className="text-xs uppercase tracking-[0.25em] text-secondary font-medium">Explore</p>
          <h1 className="text-4xl md:text-6xl mt-3 leading-[1.05] max-w-3xl">Fresh styles for your <em className="text-primary">next journey.</em></h1>
          <div className="mt-4 flex flex-wrap gap-3 text-xs text-muted-foreground" data-testid="status-freshness">
            {running && <span role="status">Finding X styles...</span>}
            {styles.length > 0 && <span>{styles.length} approved styles · latest additions first</span>}
          </div>
        </section>

        {problem && !isLoading && (
          <div role="alert" className="mb-8 flex gap-3 items-start rounded-xl border border-primary/40 bg-primary/5 p-4 text-sm" data-testid="alert-explore-problem">
            <AlertTriangle className="w-5 h-5 text-primary shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-medium">{isError ? "We couldn't reach the feed." : styles.length ? "Latest refresh incomplete. Showing saved X samples." : "Latest X refresh incomplete."}</p>
            </div>
            {isError && (
              <Button size="sm" variant="outline" onClick={() => refetch()} disabled={isFetching} data-testid="button-retry-explore">
                <RefreshCw className="w-4 h-4 mr-1.5" />Retry
              </Button>
            )}
          </div>
        )}

        {isLoading ? (
          <div className="space-y-8" aria-busy="true" data-testid="loading-explore">
            {[0, 1].map((k) => <Skeleton key={k} className="h-80 w-full rounded-2xl" />)}
          </div>
        ) : styles.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">{styles.map((s, i) => <StyleCard key={s.id} s={s} i={i} />)}</div>
        ) : !isError ? (
          <div className="rounded-2xl border border-dashed border-border p-12 text-center" data-testid="empty-explore">
            <Compass className="w-10 h-10 mx-auto text-primary" />
            <h2 className="text-2xl mt-4">{running ? "The first styles are being drawn" : "No styles published yet"}</h2>
            <p className="text-muted-foreground mt-2 max-w-md mx-auto">
              {running ? "This page updates on its own when samples are ready." : `The next refresh is ${next ?? "scheduled soon"}. Samples appear here once they are fully generated.`}
            </p>
            <Link href="/" className="inline-block mt-5 text-primary font-medium hover:underline">Make your own map</Link>
          </div>
        ) : null}
      </main>
    </div>
  );
}
