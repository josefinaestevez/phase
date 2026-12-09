import type { GeocodeResult } from "@/app/api/geocode/route";
import type { Language } from "@/lib/language";

/** What kind of place a result is, in words, for telling apart results that share a name. */
const KIND_LABELS: Record<Language, Record<string, string>> = {
  en: {
    city: "City",
    town: "Town",
    village: "Village",
    hamlet: "Hamlet",
    suburb: "Suburb",
    municipality: "Municipality",
    county: "County",
    province: "Province",
    state: "State",
    region: "Region",
    country: "Country",
    state_district: "District",
    district: "District",
  },
  es: {
    city: "Ciudad",
    town: "Localidad",
    village: "Pueblo",
    hamlet: "Aldea",
    suburb: "Barrio",
    municipality: "Municipio",
    county: "Condado",
    province: "Provincia",
    state: "Estado",
    region: "Región",
    country: "País",
    state_district: "Distrito",
    district: "Distrito",
  },
};

function coordinates(place: GeocodeResult): string {
  return `${place.lat.toFixed(2)}, ${place.lon.toFixed(2)}`;
}

/**
 * The line shown under each place's name. Results whose names are identical (a city and the
 * province named after it, say) get their kind of place, and their coordinates if that is still
 * the same, so the reader can tell which one to pick. Everything else is left as it is.
 */
export function placeDetails(places: GeocodeResult[], language: Language): string[] {
  const names = places.map((place) => place.displayName);
  return places.map((place, index) => {
    const comma = place.displayName.indexOf(",");
    const rest = comma === -1 ? "" : place.displayName.slice(comma + 1).trim();
    if (names.indexOf(place.displayName) === names.lastIndexOf(place.displayName)) return rest;
    const kind = (place.kind && KIND_LABELS[language][place.kind]) || "";
    const sameKind = places
      .filter((other, i) => i !== index && other.displayName === place.displayName)
      .some((other) => (other.kind && KIND_LABELS[language][other.kind]) === kind);
    const extra = [kind && !sameKind ? kind : "", !kind || sameKind ? coordinates(place) : ""].filter(Boolean);
    return [rest, ...extra].filter(Boolean).join(" · ");
  });
}
