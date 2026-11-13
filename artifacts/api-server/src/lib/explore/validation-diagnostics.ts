export type ValidationStage =
  | "discovery"
  | "selection"
  | "visual_review"
  | "ranking"
  | "eligibility"
  | "prompt"
  | "prompt_lookup"
  | "style_insert"
  | "image_quality"
  | "image_generation"
  | "sample_storage"
  | "source_artwork"
  | "gallery_publication";

export class ExploreValidationDiagnostics {
  private readonly counts = new Map<string, number>();

  count(stage: ValidationStage, event: string, amount = 1) {
    if (!Number.isFinite(amount) || amount <= 0) return;
    const key = `${stage}.${event}`;
    this.counts.set(key, (this.counts.get(key) ?? 0) + amount);
  }

  reject(stage: ValidationStage, reason: string, amount = 1) {
    this.count(stage, "rejected", amount);
    this.count(stage, `reason.${reason}`, amount);
  }

  snapshot() {
    return Object.fromEntries([...this.counts.entries()].sort(([a], [b]) => a.localeCompare(b)));
  }

  format() {
    const entries = Object.entries(this.snapshot());
    if (!entries.length) return "Validation counts: none recorded.";
    return `Validation counts: ${entries.map(([key, value]) => `${key}=${value}`).join(", ")}.`;
  }
}

