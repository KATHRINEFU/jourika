export type StopKind =
  | "airport"
  | "hotel"
  | "landmark"
  | "neighborhood"
  | "natural"
  | "restaurant"
  | "transit"
  | "region";

export interface ExtractedStop {
  day: number;
  raw: string;
  canonical: string;
  kind: StopKind;
}

export interface GeocodedStop extends ExtractedStop {
  latitude: number;
  longitude: number;
  displayName: string;
  countryCode: string | null;
  region: string | null;
  description: string | null;
  bbox: { north: number; south: number; east: number; west: number } | null;
  cacheHit: boolean;
}
