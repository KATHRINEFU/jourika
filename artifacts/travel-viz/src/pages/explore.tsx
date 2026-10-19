import { useEffect, useState } from "react";
import { Link } from "wouter";
import { useGetExploreStyles, getGetExploreStylesQueryKey } from "@workspace/api-client-react";
import type { ExploreStyle } from "@workspace/api-client-react";
import { ArrowLeft, ArrowRight, Compass, Copy, Check, ExternalLink, Heart, Repeat2, RefreshCw, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { EvidenceBadge, StyleEvidence, StyleWatch } from "@/components/style-evidence";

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
  const curated = s.origin === "curated";
  const useHref = `/?style=${encodeURIComponent(s.id)}`;
  return (
    <article
      className="group flex flex-col rounded-2xl overflow-hidden border border-border bg-card shadow-sm animate-in fade-in slide-in-from-bottom-4 duration-700 fill-mode-both"
      style={{ animationDelay: `${i * 120}ms` }}
      data-testid={`card-style-${s.id}`}
    >
      <Link href={useHref} className="block bg-[hsl(36_30%_92%)]" data-testid={`link-sample-${s.id}`} aria-label={`Use the style ${s.title}`}>
        <img src={s.imageUrl} alt={`Sample travel map in the style: ${s.title}`} loading="lazy"
          className="w-full h-auto object-contain" data-testid={`img-sample-${s.id}`} />
      </Link>
      <div className="p-4 flex flex-col gap-3 flex-1">
        <div>
          <p className="text-xs uppercase tracking-widest text-primary font-medium" data-testid={`badge-origin-${s.id}`}>{curated ? "Jourika curated prompt" : "Discovered on X"}</p>
          {!curated && (
            <div className="mt-2">
              {s.evidence ? <EvidenceBadge evidence={s.evidence} /> : <span className="text-xs text-muted-foreground">Earlier discovery · not trend-ranked or visually QA-reviewed</span>}
            </div>
          )}
          <h2 className="text-xl mt-1" data-testid={`text-title-${s.id}`}><Link href={useHref} className="hover:text-primary" data-testid={`link-title-${s.id}`}>{s.title}</Link></h2>
          <p className="text-sm text-muted-foreground mt-2">{s.description}</p>
        </div>
        <div>
          <Link href={useHref} className="inline-flex items-center gap-1.5 rounded-md bg-primary text-primary-foreground px-4 py-2 text-sm font-medium hover:opacity-90" data-testid={`link-use-style-${s.id}`}>Use this style <ArrowRight className="w-4 h-4" /></Link>
        </div>
        {!curated && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <a href={s.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-secondary font-medium underline-offset-4 hover:underline" data-testid={`link-source-${s.id}`}>
            {s.author} on X <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <span className="inline-flex items-center gap-1 text-muted-foreground" aria-label={`${s.likes} likes`}><Heart className="w-3.5 h-3.5" />{s.likes.toLocaleString()}</span>
          <span className="inline-flex items-center gap-1 text-muted-foreground" aria-label={`${s.reposts} reposts`}><Repeat2 className="w-3.5 h-3.5" />{s.reposts.toLocaleString()}</span>
        </div>
        )}
        {!curated && s.evidence && <StyleEvidence evidence={s.evidence} />}
        {!curated && <details className="rounded-lg bg-accent/60 p-3 text-sm">
          <summary className="cursor-pointer font-medium">Original prompt from X</summary>
          <p className="mt-2 whitespace-pre-wrap text-muted-foreground" data-testid={`text-original-${s.id}`}>{s.originalPrompt}</p>
          {!curated && <a href={s.promptSourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 mt-2 text-primary underline">Read the published prompt <ExternalLink className="w-3 h-3" /></a>}
        </details>}
        <details className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm" data-testid={`details-adapted-${s.id}`}>
          <summary className="cursor-pointer font-medium text-primary">Adapted prompt</summary>
          <div className="mt-2">
          <p className="whitespace-pre-wrap" data-testid={`text-adapted-${s.id}`}>{s.adaptedPrompt}</p>
          <div className="mt-3"><CopyBtn text={s.adaptedPrompt} id={s.id} /></div>
          </div>
        </details>
        <details className="rounded-lg bg-accent/60 p-3 text-sm">
          <summary className="cursor-pointer font-medium">Example itinerary</summary>
          <p className="mt-2 whitespace-pre-wrap text-muted-foreground" data-testid={`text-itinerary-${s.id}`}>{s.sampleItinerary}</p>
        </details>
        <p className="text-xs text-muted-foreground mt-auto">{curated ? `Added ${fmt(s.discoveredAt) ?? "recently"} · Jourika starter collection` : `Found ${fmt(s.discoveredAt) ?? "recently"} · ${s.evidence ? `style score ${s.score}/100` : `legacy post-interaction score ${s.score}`}`}</p>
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

      <main className="max-w-6xl mx-auto px-4">
        <section className="py-12 md:py-16">
          <p className="text-xs uppercase tracking-[0.25em] text-secondary font-medium">Explore</p>
          <h1 className="text-4xl md:text-6xl mt-3 leading-[1.05] max-w-3xl">Fresh styles for your <em className="text-primary">next journey.</em></h1>
          <p className="mt-4 text-muted-foreground max-w-2xl">
            Illustrated map styles, rewritten so the route, stops and labels stay readable.
          </p>
          <div className="mt-4 grid sm:grid-cols-2 gap-3 max-w-3xl text-sm" data-testid="text-explore-explainer">
            <p className="rounded-lg bg-accent/60 p-3"><span className="font-medium">Evidence-led X discovery.</span> We visually review sampled works, group similar techniques, and separate popular posts from styles spreading across creators. Only verified published prompts and samples that pass AI-assisted map checks enter the new collection.</p>
            <p className="rounded-lg bg-accent/60 p-3"><span className="font-medium">Curated starter collection.</span> Prompts written by Jourika so there is always something to try. They are not X trends and have no X source.</p>
          </div>
          {data && (
            <p className="mt-3 text-sm text-muted-foreground" data-testid="text-ranking">{data.rankingDescription}</p>
          )}
          <div className="mt-5 flex flex-wrap gap-2 text-xs" data-testid="status-freshness">
            {running && <span className="px-3 py-1 rounded-full bg-secondary text-secondary-foreground" role="status">Finding today's styles...</span>}
            {success && <span className="px-3 py-1 rounded-full bg-accent">Last updated {success}</span>}
            {next && <span className="px-3 py-1 rounded-full bg-accent">Next eligible refresh window {next}</span>}
            {data && <span className="px-3 py-1 rounded-full bg-accent">Up to {data.dailyLimit} image attempts per day</span>}
          </div>
          {data?.researchLimits && (
            <details className="mt-4 max-w-3xl text-sm text-muted-foreground" data-testid="details-research-method">
              <summary className="cursor-pointer font-medium">How selection and spending are limited</summary>
              <div className="mt-2 space-y-2">
                <p>Up to {data.researchLimits.searchRequests} discovery searches / {data.researchLimits.returnedSearchPosts} returned posts,
                  {" "}{data.researchLimits.visuallyReviewedPosts} source-image reviews, {data.researchLimits.totalXRequests} total X requests,
                  {" "}{data.researchLimits.analysisCalls} model analysis calls and {data.researchLimits.imageAttempts} image attempts per UTC day. Failures count; opening this page makes no discovery or generation calls.</p>
                <p>Trending requires at least 3 distinct sampled creators in 72 hours, at least 96 hours of style-specific collection history on 3 days, and positive creator growth over comparable 48-hour windows. A zero baseline is not called growth. Otherwise styles remain candidates, emerging styles or popular single posts.</p>
                <p>Related keywords are searched across techniques, tools and languages. Accounts contribute at most two source-image reviews per run. Exact image hashes, copied captions and already published style groups are deduplicated. Quality rejection never triggers an automatic regeneration.</p>
              </div>
            </details>
          )}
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
        {!isLoading && !isError && <StyleWatch discoveries={data?.discoveries ?? []} />}
      </main>
    </div>
  );
}
