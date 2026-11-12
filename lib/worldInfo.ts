/** Structured world facts. Edit values here — the card reads from this file. */

export interface WorldFact {
  label: string;
  value: string;
}

export interface WorldInfo {
  id: "earth" | "sun";
  name: string;
  tagline: string;
  facts: WorldFact[];
  didYouKnow: string;
  safetyNote?: string; // Sun only
}

export const WORLD_INFO: Record<"earth" | "sun", WorldInfo> = {
  earth: {
    id: "earth",
    name: "Earth",
    tagline: "Our home planet",
    facts: [
      { label: "Type",               value: "Rocky planet (3rd from the Sun)" },
      { label: "Diameter",           value: "12,742 km" },
      { label: "Mass",               value: "5.97 × 10²⁴ kg" },
      { label: "Distance from Sun",  value: "149.6 million km (1 AU)" },
      { label: "Day length",         value: "24 h (23 h 56 m sidereal)" },
      { label: "Year length",        value: "365.25 days" },
      { label: "Axial tilt",         value: "23.4°" },
      { label: "Surface gravity",    value: "9.81 m/s²" },
      { label: "Avg temperature",    value: "~15 °C" },
      { label: "Moons",              value: "1" },
      { label: "Atmosphere",         value: "~78% N₂, 21% O₂" },
      { label: "Surface",            value: "~71% water" },
      { label: "Age",                value: "~4.54 billion years" },
    ],
    didYouKnow: "Earth is the only known planet with confirmed life.",
  },

  sun: {
    id: "sun",
    name: "The Sun",
    tagline: "The star at the center of our solar system",
    facts: [
      { label: "Type",                   value: "Yellow dwarf star (G2V)" },
      { label: "Diameter",               value: "~1.39 million km (109× Earth)" },
      { label: "Mass",                   value: "1.99 × 10³⁰ kg (~333,000 Earths)" },
      { label: "Distance from Earth",    value: "149.6 million km (1 AU)" },
      { label: "Light travel to Earth",  value: "~8 min 20 s" },
      { label: "Surface temperature",    value: "~5,500 °C" },
      { label: "Core temperature",       value: "~15 million °C" },
      { label: "Composition",            value: "~73% H, 25% He" },
      { label: "Equatorial rotation",    value: "~25 days" },
      { label: "Surface gravity",        value: "274 m/s²" },
      { label: "Age",                    value: "~4.6 billion years" },
    ],
    didYouKnow: "The Sun holds about 99.86% of all the mass in our solar system.",
    safetyNote: "Never look at the Sun without certified solar filters.",
  },
};

