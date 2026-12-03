export type DrinkType = "tea" | "black_coffee" | "none";

export type PreferenceData = {
  id: string;
  teaOrBlackCoffee: DrinkType;
  sugar: number;
};

export type PreferenceInput = {
  teaOrBlackCoffee: DrinkType;
  sugar: number;
};

export const DRINK_OPTIONS: readonly {
  value: DrinkType;
  label: string;
  badgeClass: string;
}[] = [
  {
    value: "tea",
    label: "Tea",
    badgeClass: "bg-amber-50 text-amber-800 ring-amber-600/20",
  },
  {
    value: "black_coffee",
    label: "Black Coffee",
    badgeClass: "bg-stone-100 text-stone-800 ring-stone-600/20",
  },
  {
    value: "none",
    label: "None",
    badgeClass: "bg-gray-50 text-gray-600 ring-gray-500/15",
  },
];

export const SUGAR_PRESETS = [0, 1, 2, 3, 4] as const;

export function normalizeDrink(raw: string | null | undefined): DrinkType {
  if (raw === "black_coffee" || raw === "none" || raw === "tea") {
    return raw;
  }
  return "tea";
}

export function clampSugar(value: number, drink: DrinkType): number {
  if (drink === "none") return 0;
  if (!Number.isFinite(value)) return 1;
  return Math.max(0, Math.min(10, Math.round(value)));
}

export function getDrinkMeta(drink: DrinkType) {
  return (
    DRINK_OPTIONS.find((opt) => opt.value === drink) ?? DRINK_OPTIONS[0]
  );
}

export function formatSugarLabel(sugar: number): string {
  if (sugar === 0) return "No Sugar";
  return sugar === 1 ? "1 Spoon" : `${sugar} Spoons`;
}
