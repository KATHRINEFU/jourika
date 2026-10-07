import { useEffect, useState } from "react";
import { Link } from "wouter";
import { useGetExploreStyles, getGetExploreStylesQueryKey } from "@workspace/api-client-react";
import type { ExploreStyle } from "@workspace/api-client-react";
import { ArrowLeft, Compass, Copy, Check, ExternalLink, Heart, Repeat2, RefreshCw, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";

const TITLE = "Explore travel map styles | Jourika";
const DESC = "Discover daily illustrated travel-map styles shared by creators on X, adapted into readable itinerary maps.";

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

function StyleCard({ s, i }: { s: ExploreStyle; i: number }) {
  return (
    <article
      className="group grid md:grid-cols-5 gap-0 rounded-2xl overflow-hidden border border-border bg-card shadow-sm animate-in fade-in slide-in-from-bottom-4 duration-700 fill-mode-both"
      style={{ animationDelay: `${i * 120}ms` }}
      data-testid={`card-style-${s.id}`}
    >
      <div className="md:col-span-3 bg-[hsl(36_30%_92%)] overflow-hidden">
        <img src={s.imageUrl} alt={`Sample travel map in the style: ${s.title}`} loading="lazy"
          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]" data-testid={`img-sample-${s.id}`} />
      </div>
      <div className="md:col-span-2 p-5 md:p-6 flex flex-col gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-primary font-medium">No. {i + 1} today</p>
          <h2 className="text-2xl mt-1" data-testid={`text-title-${s.id}`}>{s.title}</h2>
          <p className="text-sm text-muted-foreground mt-2">{s.description}</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <a href={s.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-secondary font-medium underline-offset-4 hover:underline" data-testid={`link-source-${s.id}`}>
            {s.author} on X <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <span className="inline-flex items-center gap-1 text-muted-foreground" aria-label={`${s.likes} likes`}><Heart className="w-3.5 h-3.5" />{s.likes.toLocaleString()}</span>
          <span className="inline-flex items-center gap-1 text-muted-foreground" aria-label={`${s.reposts} reposts`}><Repeat2 className="w-3.5 h-3.5" />{s.reposts.toLocaleString()}</span>
        </div>
        <details className="rounded-lg bg-accent/60 p-3 text-sm">
          <summary className="cursor-pointer font-medium">Original prompt from X</summary>
          <p className="mt-2 whitespace-pre-wrap text-muted-foreground" data-testid={`text-original-${s.id}`}>{s.originalPrompt}</p>
          <a href={s.promptSourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 mt-2 text-primary underline">Read the published prompt <ExternalLink className="w-3 h-3" /></a>
        </details>
        <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm">
          <p className="font-medium text-primary mb-1">Adapted for readable maps</p>
          <p className="whitespace-pre-wrap" data-testid={`text-adapted-${s.id}`}>{s.adaptedPrompt}</p>
          <div className="mt-3"><CopyBtn text={s.adaptedPrompt} id={s.id} /></div>
        </div>
        <details className="rounded-lg bg-accent/60 p-3 text-sm">
          <summary className="cursor-pointer font-medium">Example itinerary</summary>
          <p className="mt-2 whitespace-pre-wrap text-muted-foreground" data-testid={`text-itinerary-${s.id}`}>{s.sampleItinerary}</p>
        </details>
        <p className="text-xs text-muted-foreground mt-auto">Found {fmt(s.discoveredAt) ?? "recently"} · score {s.score}</p>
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

  const styles = data?.styles ?? [];
  const running = data?.status === "running";
  const problem = isError || data?.status === "error" || data?.status === "partial";
  const success = fmt(data?.lastSuccessAt);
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

      <main className="max-w-5xl mx-auto px-4">
        <section className="py-12 md:py-16">
          <p className="text-xs uppercase tracking-[0.25em] text-secondary font-medium">Explore</p>
          <h1 className="text-4xl md:text-6xl mt-3 leading-[1.05] max-w-3xl">Fresh styles for your <em className="text-primary">next journey.</em></h1>
          <p className="mt-4 text-muted-foreground max-w-2xl">
            Visual looks shared by creators on X, rewritten so the route, stops and labels stay readable.
          </p>
          {data && (
            <p className="mt-3 text-sm text-muted-foreground" data-testid="text-ranking">{data.rankingDescription}</p>
          )}
          <div className="mt-5 flex flex-wrap gap-2 text-xs" data-testid="status-freshness">
            {running && <span className="px-3 py-1 rounded-full bg-secondary text-secondary-foreground" role="status">Finding today's styles...</span>}
            {success && <span className="px-3 py-1 rounded-full bg-accent">Last updated {success}</span>}
            {next && <span className="px-3 py-1 rounded-full bg-accent">Next refresh {next}</span>}
            {data && <span className="px-3 py-1 rounded-full bg-accent">Up to {data.dailyLimit} per day</span>}
          </div>
        </section>

        {problem && !isLoading && (
          <div role="alert" className="mb-8 flex gap-3 items-start rounded-xl border border-primary/40 bg-primary/5 p-4 text-sm" data-testid="alert-explore-problem">
            <AlertTriangle className="w-5 h-5 text-primary shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-medium">{isError ? "We couldn't reach the feed." : "Today's refresh didn't fully finish."}</p>
              <p className="text-muted-foreground">
                {isError ? "" : data?.message ? `${data.message} ` : ""}
                {styles.length > 0 ? "Earlier samples are still shown below." : "Check back soon."}
              </p>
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
          <div className="space-y-10">{styles.map((s, i) => <StyleCard key={s.id} s={s} i={i} />)}</div>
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
