import type { ExploreEvidence } from "@workspace/api-client-react";
import { ExternalLink } from "lucide-react";

const LABELS: Record<ExploreEvidence["label"], string> = {
  candidate: "Candidate",
  emerging: "Emerging in sample",
  "popular-post": "Popular post · not a trend",
  trending: "Trending in sample",
};

export function EvidenceBadge({ evidence }: { evidence: ExploreEvidence }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
      evidence.label === "trending" ? "bg-primary/10 text-primary" : "bg-accent text-foreground"
    }`} data-testid={`badge-evidence-${evidence.styleKey}`}>
      {LABELS[evidence.label]}
    </span>
  );
}

export function StyleEvidence({ evidence }: { evidence: ExploreEvidence }) {
  const start = new Date(evidence.windowStart).toLocaleDateString();
  const end = new Date(evidence.windowEnd).toLocaleDateString();
  return (
    <details className="rounded-lg border border-border p-3 text-sm" data-testid={`details-evidence-${evidence.styleKey}`}>
      <summary className="cursor-pointer font-medium">Why this style was selected</summary>
      <div className="mt-3 space-y-2 text-muted-foreground">
        <p>{evidence.reason}</p>
        <p>{evidence.independentAuthors} distinct sampled accounts · {evidence.postCount} distinct works · {start}–{end}</p>
        <p>{evidence.promptAvailable ? "A creator-published prompt was verified verbatim." : "A usable published prompt has not been verified. Observation only."}</p>
        {evidence.qualityChecked && <p>Sample passed AI-assisted checks for stops, labels, daily routes, obvious layout errors and style. This is not human approval or verified map accuracy.</p>}
        <p>Counts reflect our limited search sample, not the whole of X. Exact image hashes and copied captions are deduplicated; cropped/re-encoded copies may escape detection. Authorship is not independently verified.</p>
        <ul className="space-y-1">
          {evidence.sources.map((source) => (
            <li key={source.url}>
              <a href={source.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
                @{source.author} · {new Date(source.postedAt).toLocaleDateString()} <ExternalLink className="h-3 w-3" />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}

export function StyleWatch({ discoveries }: { discoveries: ExploreEvidence[] }) {
  return (
    <section className="mt-12 border-t border-border pt-8" aria-labelledby="style-watch-title" data-testid="section-style-watch">
      <p className="text-xs uppercase tracking-widest text-primary">Research notebook</p>
      <h2 id="style-watch-title" className="mt-2 text-2xl">Style watch</h2>
      <p className="mt-2 mb-5 max-w-3xl text-sm text-muted-foreground">
        Visually reviewed styles observed in our search sample. A popular post is not automatically a trend.
        Observations can appear here without a reusable prompt or a published map sample.
      </p>
      {discoveries.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {discoveries.map((evidence) => (
            <article key={evidence.styleKey} className="rounded-xl border border-border bg-card p-4 space-y-3" data-testid={`watch-style-${evidence.styleKey}`}>
              <EvidenceBadge evidence={evidence} />
              <h3 className="text-lg">{evidence.title}</h3>
              <p className="text-sm text-muted-foreground">{evidence.description}</p>
              <p className="text-xs text-muted-foreground">{evidence.independentAuthors} sampled accounts · {evidence.postCount} works</p>
              <StyleEvidence evidence={evidence} />
            </article>
          ))}
        </div>
      ) : (
        <p className="rounded-xl bg-accent/60 p-5 text-sm text-muted-foreground" data-testid="empty-style-watch">
          No recent evidence collected under these rules yet. Existing map samples remain available;
          no trend labels are inferred from the curated collection or older discoveries.
        </p>
      )}
    </section>
  );
}
