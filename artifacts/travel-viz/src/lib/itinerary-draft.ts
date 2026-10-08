const KEY = "jourika-itinerary-draft";
export type ItineraryDraft = { itinerary: string; source: "manual" | "quick_start" };

export function readItineraryDraft(): ItineraryDraft {
  try {
    const value = JSON.parse(sessionStorage.getItem(KEY) || "null");
    if (value && typeof value.itinerary === "string") {
      return { itinerary: value.itinerary, source: value.source === "quick_start" ? "quick_start" : "manual" };
    }
  } catch {
    // Storage can be unavailable in private/restricted browser contexts.
  }
  return { itinerary: "", source: "manual" };
}

export function saveItineraryDraft(draft: ItineraryDraft) {
  try {
    if (draft.itinerary) sessionStorage.setItem(KEY, JSON.stringify(draft));
    else sessionStorage.removeItem(KEY);
  } catch {
    // The editor remains usable if browser storage is unavailable.
  }
}
