"use client";

import { useMemo, useState } from "react";
import { Temporal } from "temporal-polyfill";
import { upsertEmployeePreference } from "@/app/actions/employee";
import {
  DRINK_OPTIONS,
  SUGAR_PRESETS,
  clampSugar,
  formatSugarLabel,
  getDrinkMeta,
  type DrinkType,
  type PreferenceData,
} from "@/lib/preference";
import { toast } from "sonner";
import {
  Calendar,
  Check,
  Coffee,
  Copy,
  CupSoda,
  Minus,
  Plus,
  RotateCcw,
  Search,
  UserCheck,
  UserX,
  Users,
} from "lucide-react";

type EmployeeWithPreference = {
  id: string;
  empId?: string | null;
  name: string;
  slug: string;
  type: "REGULAR" | "CLEANER";
  isActive: boolean;
  preference: PreferenceData | null;
};

type ActiveTab = "DAILY" | "STAFF";
type DrinkFilter = "ALL" | DrinkType | "UNSET";

type DayStats = {
  absentEmployees: EmployeeWithPreference[];
  presentCount: number;
  absentCount: number;
  totalRegular: number;
  teaCount: number;
  coffeeCount: number;
  noneCount: number;
  unsetCount: number;
  teaBreakdown: [number, number][];
  coffeeBreakdown: [number, number][];
};

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

function calculateDayStats(
  regularEmployees: EmployeeWithPreference[],
  absentIds: Set<string>,
): DayStats {
  const absentEmployees: EmployeeWithPreference[] = [];
  const teaBySugar = new Map<number, number>();
  const coffeeBySugar = new Map<number, number>();
  let presentCount = 0;
  let teaCount = 0;
  let coffeeCount = 0;
  let noneCount = 0;
  let unsetCount = 0;

  for (const emp of regularEmployees) {
    if (absentIds.has(emp.id)) {
      absentEmployees.push(emp);
      continue;
    }

    presentCount++;

    if (!emp.preference) {
      unsetCount++;
      continue;
    }

    const { teaOrBlackCoffee, sugar } = emp.preference;
    if (teaOrBlackCoffee === "tea") {
      teaCount++;
      teaBySugar.set(sugar, (teaBySugar.get(sugar) ?? 0) + 1);
    } else if (teaOrBlackCoffee === "black_coffee") {
      coffeeCount++;
      coffeeBySugar.set(sugar, (coffeeBySugar.get(sugar) ?? 0) + 1);
    } else {
      noneCount++;
    }
  }

  const sortBreakdown = (map: Map<number, number>) =>
    Array.from(map.entries()).sort(([a], [b]) => a - b);

  return {
    absentEmployees,
    presentCount,
    absentCount: absentEmployees.length,
    totalRegular: regularEmployees.length,
    teaCount,
    coffeeCount,
    noneCount,
    unsetCount,
    teaBreakdown: sortBreakdown(teaBySugar),
    coffeeBreakdown: sortBreakdown(coffeeBySugar),
  };
}

function getDateMeta(dateStr: string) {
  try {
    const d = Temporal.PlainDate.from(dateStr);
    const dayName = WEEKDAYS[d.dayOfWeek - 1] ?? "";
    return { dayName, isSunday: d.dayOfWeek === 7 };
  } catch {
    return { dayName: "", isSunday: false };
  }
}

export default function PreferencesClient({
  initialEmployees,
  initialTodayStr,
}: {
  initialEmployees: EmployeeWithPreference[];
  initialTodayStr: string;
}) {
  const [employees, setEmployees] = useState(initialEmployees);
  const [activeTab, setActiveTab] = useState<ActiveTab>("DAILY");

  // Ephemeral client-only daily calculator state (not stored in DB)
  const [absentIds, setAbsentIds] = useState<Set<string>>(() => new Set());
  const [copiedDaily, setCopiedDaily] = useState(false);

  // Staff preferences tab state
  const [search, setSearch] = useState("");
  const [drinkFilter, setDrinkFilter] = useState<DrinkFilter>("ALL");
  const [showInactive, setShowInactive] = useState(false);
  const [savingPrefId, setSavingPrefId] = useState<string | null>(null);

  // Regular active staff sorted A-Z (used for Daily Present + Tea/Coffee calculation)
  const activeRegularEmployees = useMemo(
    () =>
      employees
        .filter((emp) => emp.isActive && emp.type === "REGULAR")
        .sort((a, b) =>
          a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
        ),
    [employees],
  );

  const dayStats = useMemo(
    () => calculateDayStats(activeRegularEmployees, absentIds),
    [activeRegularEmployees, absentIds],
  );

  const todayMeta = useMemo(
    () => getDateMeta(initialTodayStr),
    [initialTodayStr],
  );

  function handleToggleAbsent(empId: string) {
    setAbsentIds((prev) => {
      const next = new Set(prev);
      if (next.has(empId)) {
        next.delete(empId);
      } else {
        next.add(empId);
      }
      return next;
    });
  }

  function handleMarkAllPresent() {
    setAbsentIds(new Set());
  }

  function handleMarkAllAbsent() {
    setAbsentIds(new Set(activeRegularEmployees.map((e) => e.id)));
  }

  async function handleCopyDailyOrder() {
    const dayTag = todayMeta.dayName ? ` (${todayMeta.dayName})` : "";
    const lines: string[] = [
      `Daily Order - ${initialTodayStr}${dayTag}`,
      `Present Regular Employees: ${dayStats.presentCount} / ${dayStats.totalRegular}`,
      "",
      `Tea: ${dayStats.teaCount}`,
      ...dayStats.teaBreakdown.map(
        ([sugar, count]) => `  - ${formatSugarLabel(sugar)}: ${count}`,
      ),
      "",
      `Black Coffee: ${dayStats.coffeeCount}`,
      ...dayStats.coffeeBreakdown.map(
        ([sugar, count]) => `  - ${formatSugarLabel(sugar)}: ${count}`,
      ),
    ];

    if (dayStats.absentCount > 0) {
      lines.push(
        "",
        `Absent (${dayStats.absentCount}): ${dayStats.absentEmployees.map((e) => e.name).join(", ")}`,
      );
    }

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopiedDaily(true);
      toast.success("Daily order copied to clipboard");
      setTimeout(() => setCopiedDaily(false), 2000);
    } catch {
      toast.error("Could not copy to clipboard");
    }
  }

  // Staff preference editor logic
  const activePool = useMemo(
    () => employees.filter((emp) => (showInactive ? true : emp.isActive)),
    [employees, showInactive],
  );

  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activePool
      .filter((emp) => {
        if (
          q &&
          !emp.name.toLowerCase().includes(q) &&
          !(emp.empId && emp.empId.toLowerCase().includes(q))
        ) {
          return false;
        }
        if (drinkFilter === "UNSET") return emp.preference === null;
        if (drinkFilter !== "ALL") {
          return emp.preference?.teaOrBlackCoffee === drinkFilter;
        }
        return true;
      })
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
      );
  }, [activePool, search, drinkFilter]);

  async function handleUpdatePreference(
    emp: EmployeeWithPreference,
    next: { teaOrBlackCoffee: DrinkType; sugar: number } | null,
  ) {
    const prevPref = emp.preference;
    const optimisticPref = next
      ? {
          id: prevPref?.id ?? "temp-id",
          teaOrBlackCoffee: next.teaOrBlackCoffee,
          sugar: clampSugar(next.sugar, next.teaOrBlackCoffee),
        }
      : null;

    setSavingPrefId(emp.id);
    setEmployees((list) =>
      list.map((item) =>
        item.id === emp.id ? { ...item, preference: optimisticPref } : item,
      ),
    );

    try {
      const saved = await upsertEmployeePreference(emp.id, next);
      setEmployees((list) =>
        list.map((item) =>
          item.id === emp.id ? { ...item, preference: saved } : item,
        ),
      );
      if (saved) {
        const meta = getDrinkMeta(saved.teaOrBlackCoffee);
        const suffix =
          saved.teaOrBlackCoffee === "none"
            ? ""
            : ` (${formatSugarLabel(saved.sugar)})`;
        toast.success(`${emp.name}: ${meta.label}${suffix}`);
      } else {
        toast.success(`Cleared preference for ${emp.name}`);
      }
    } catch (error) {
      console.error(error);
      setEmployees((list) =>
        list.map((item) =>
          item.id === emp.id ? { ...item, preference: prevPref } : item,
        ),
      );
      toast.error(`Failed to update preference for ${emp.name}`);
    } finally {
      setSavingPrefId(null);
    }
  }

  return (
    <div className="p-4 sm:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-gray-900">
            Tea &amp; Coffee Counter
          </h1>
          <p className="mt-1 text-sm sm:text-base text-gray-500">
            Calculate today&apos;s present regular employees and Tea / Black
            Coffee counts, and manage staff preferences.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex gap-6" role="tablist" aria-label="Views">
          <button
            id="tab-daily"
            type="button"
            role="tab"
            aria-selected={activeTab === "DAILY"}
            aria-controls="panel-daily"
            onClick={() => setActiveTab("DAILY")}
            className={`whitespace-nowrap border-b-2 py-3.5 px-1 text-sm font-medium transition-colors cursor-pointer ${
              activeTab === "DAILY"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700"
            }`}
          >
            Daily Count
          </button>
          <button
            id="tab-staff"
            type="button"
            role="tab"
            aria-selected={activeTab === "STAFF"}
            aria-controls="panel-staff"
            onClick={() => setActiveTab("STAFF")}
            className={`whitespace-nowrap border-b-2 py-3.5 px-1 text-sm font-medium transition-colors cursor-pointer ${
              activeTab === "STAFF"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700"
            }`}
          >
            Staff Preferences ({employees.filter((e) => e.isActive).length})
          </button>
        </nav>
      </div>

      {activeTab === "DAILY" && (
        <div
          id="panel-daily"
          role="tabpanel"
          aria-labelledby="tab-daily"
          className="space-y-5"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-4 sm:p-5 rounded-xl border border-gray-200 shadow-xs">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <Calendar
                  size={18}
                  className="text-blue-600"
                  aria-hidden="true"
                />
                <span className="text-sm font-semibold text-gray-800">
                  Today&apos;s Date:
                </span>
              </div>
              <span className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-1.5 text-sm font-medium text-gray-800">
                {initialTodayStr}
              </span>
              {todayMeta.dayName && (
                <span
                  className={`inline-flex items-center rounded-md px-2.5 py-1 text-xs font-semibold ${
                    todayMeta.isSunday
                      ? "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/20"
                      : "bg-gray-100 text-gray-700"
                  }`}
                >
                  {todayMeta.dayName}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleMarkAllPresent}
                className="inline-flex items-center gap-1.5 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-xs font-medium text-green-700 hover:bg-green-100 transition-colors cursor-pointer"
              >
                <UserCheck size={14} aria-hidden="true" />
                Mark All Present
              </button>
              <button
                type="button"
                onClick={handleMarkAllAbsent}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-100 transition-colors cursor-pointer"
              >
                <UserX size={14} aria-hidden="true" />
                Mark All Absent
              </button>
              <button
                type="button"
                onClick={handleCopyDailyOrder}
                className="inline-flex items-center gap-1.5 rounded-lg bg-gray-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-gray-800 shadow-xs transition-colors cursor-pointer"
              >
                {copiedDaily ? (
                  <Check
                    size={14}
                    className="text-green-400"
                    aria-hidden="true"
                  />
                ) : (
                  <Copy size={14} aria-hidden="true" />
                )}
                {copiedDaily ? "Copied!" : "Copy Daily Order"}
              </button>
            </div>
          </div>

          {/* 4 Summary Cards for Today's Count */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2 text-sm font-semibold text-gray-600">
                <Users size={16} className="text-blue-600" aria-hidden="true" />
                <span>Present Employees</span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <p className="text-3xl font-bold text-gray-900">
                  {dayStats.presentCount}
                </p>
                <span className="text-sm font-medium text-gray-400">
                  / {dayStats.totalRegular} regular
                </span>
              </div>
              <p className="mt-2 text-xs text-gray-500">
                Absent: {dayStats.absentCount} &bull; Excludes Cleaners
              </p>
            </div>

            <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2 text-sm font-semibold text-gray-600">
                <Coffee
                  size={16}
                  className="text-amber-600"
                  aria-hidden="true"
                />
                <span>Tea Count</span>
              </div>
              <p className="mt-2 text-3xl font-bold text-amber-700">
                {dayStats.teaCount}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {dayStats.teaBreakdown.length === 0 ? (
                  <span className="text-xs text-gray-400">No tea needed</span>
                ) : (
                  dayStats.teaBreakdown.map(([sugar, count]) => (
                    <span
                      key={sugar}
                      className="inline-flex items-center rounded-md bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-600/20"
                    >
                      {formatSugarLabel(sugar)}: {count}
                    </span>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2 text-sm font-semibold text-gray-600">
                <CupSoda
                  size={16}
                  className="text-stone-700"
                  aria-hidden="true"
                />
                <span>Black Coffee Count</span>
              </div>
              <p className="mt-2 text-3xl font-bold text-stone-800">
                {dayStats.coffeeCount}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {dayStats.coffeeBreakdown.length === 0 ? (
                  <span className="text-xs text-gray-400">
                    No black coffee needed
                  </span>
                ) : (
                  dayStats.coffeeBreakdown.map(([sugar, count]) => (
                    <span
                      key={sugar}
                      className="inline-flex items-center rounded-md bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-800 ring-1 ring-inset ring-stone-600/20"
                    >
                      {formatSugarLabel(sugar)}: {count}
                    </span>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2 text-sm font-semibold text-gray-600">
                <Users size={16} className="text-gray-400" aria-hidden="true" />
                <span>None / Not Set (Present)</span>
              </div>
              <p className="mt-2 text-3xl font-bold text-gray-900">
                {dayStats.noneCount + dayStats.unsetCount}
              </p>
              <p className="mt-2 text-xs text-gray-500">
                None: {dayStats.noneCount} &bull; Not Set: {dayStats.unsetCount}
              </p>
            </div>
          </div>

          {/* Quick Presence Checklist for Today's Count */}
          <div className="rounded-xl border border-gray-100 bg-white shadow-sm overflow-hidden">
            <div className="border-b border-gray-100 bg-gray-50/50 px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-gray-900">
                  Regular Employees ({dayStats.presentCount} Present)
                </h2>
                <p className="text-xs text-gray-500">
                  Click any employee&apos;s button to toggle Present / Absent
                  for today&apos;s beverage count (temporary only, not saved).
                </p>
              </div>
            </div>
            <div className="p-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {activeRegularEmployees.map((emp) => {
                const isAbsent = absentIds.has(emp.id);
                const drinkMeta = emp.preference
                  ? getDrinkMeta(emp.preference.teaOrBlackCoffee)
                  : null;

                return (
                  <div
                    key={emp.id}
                    className={`flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 transition-colors ${
                      isAbsent
                        ? "border-red-200 bg-red-50/40"
                        : "border-gray-200 bg-white"
                    }`}
                  >
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-medium truncate ${
                          isAbsent
                            ? "text-gray-500 line-through"
                            : "text-gray-900"
                        }`}
                      >
                        {emp.name}
                      </p>
                      <div className="mt-0.5 flex items-center gap-1.5 text-xs">
                        {drinkMeta ? (
                          <>
                            <span
                              className={`inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-medium ring-1 ring-inset ${drinkMeta.badgeClass}`}
                            >
                              {drinkMeta.label}
                            </span>
                            {emp.preference &&
                              emp.preference.teaOrBlackCoffee !== "none" && (
                                <span className="text-gray-500">
                                  {formatSugarLabel(emp.preference.sugar)}
                                </span>
                              )}
                          </>
                        ) : (
                          <span className="text-gray-400">Not set</span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      aria-pressed={!isAbsent}
                      aria-label={`${isAbsent ? "Absent" : "Present"} — ${emp.name}`}
                      onClick={() => handleToggleAbsent(emp.id)}
                      className={`shrink-0 inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        isAbsent
                          ? "border border-red-200 bg-red-50 text-red-700 hover:bg-green-50 hover:text-green-700 hover:border-green-200"
                          : "border border-gray-200 bg-gray-50 text-gray-700 hover:bg-red-50 hover:text-red-700 hover:border-red-200"
                      }`}
                    >
                      {isAbsent ? (
                        <>
                          <UserX size={13} aria-hidden="true" />
                          Absent
                        </>
                      ) : (
                        <>
                          <Check
                            size={13}
                            className="text-green-600"
                            aria-hidden="true"
                          />
                          Present
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {activeTab === "STAFF" && (
        <div
          id="panel-staff"
          role="tabpanel"
          aria-labelledby="tab-staff"
          className="rounded-xl border border-gray-100 bg-white shadow-sm overflow-hidden flex flex-col"
        >
          <div className="border-b border-gray-100 bg-white p-4 sm:p-6 flex flex-col gap-4 lg:flex-row lg:items-center justify-between">
            <search className="relative max-w-md flex-1">
              <label htmlFor="preference-search" className="sr-only">
                Search employees
              </label>
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                size={18}
                aria-hidden="true"
              />
              <input
                id="preference-search"
                type="search"
                placeholder="Search employee name or ID..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                className="w-full rounded-lg border border-gray-200 pl-10 pr-4 py-2 text-sm outline-none transition-all focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              />
            </search>

            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label htmlFor="drink-filter" className="sr-only">
                  Filter by beverage
                </label>
                <select
                  id="drink-filter"
                  value={drinkFilter}
                  onChange={(e) =>
                    setDrinkFilter(e.target.value as DrinkFilter)
                  }
                  className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none transition-all focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 bg-white"
                >
                  <option value="ALL">All Preferences</option>
                  <option value="tea">Tea</option>
                  <option value="black_coffee">Black Coffee</option>
                  <option value="none">None</option>
                  <option value="UNSET">Not Set</option>
                </select>
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-gray-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showInactive}
                  onChange={(e) => setShowInactive(e.target.checked)}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-600"
                />
                Show inactive staff
              </label>
            </div>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-label="Employee beverage preferences"
            className="flex-1 overflow-x-auto"
          >
            <table className="w-full text-left text-sm">
              <caption className="sr-only">
                Employee tea, black coffee, and sugar preferences
              </caption>
              <thead className="bg-gray-50/50 text-gray-500 border-b border-gray-100">
                <tr>
                  <th scope="col" className="px-6 py-3 font-medium">
                    Employee
                  </th>
                  <th scope="col" className="px-6 py-3 font-medium">
                    Drink
                  </th>
                  <th scope="col" className="px-6 py-3 font-medium">
                    Sugar (Spoons)
                  </th>
                  <th scope="col" className="px-6 py-3 font-medium text-right">
                    Reset
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredStaff.map((emp) => {
                  const currentDrink = emp.preference?.teaOrBlackCoffee ?? null;
                  const currentSugar = emp.preference?.sugar ?? 1;
                  const isSaving = savingPrefId === emp.id;

                  return (
                    <tr
                      key={emp.id}
                      className={`transition-colors hover:bg-gray-50/50 ${
                        isSaving ? "opacity-75" : ""
                      }`}
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium text-gray-900">
                            {emp.name}
                          </span>
                          {emp.empId && (
                            <span className="text-xs text-gray-400">
                              #{emp.empId}
                            </span>
                          )}
                          {emp.type === "CLEANER" && (
                            <span className="inline-flex items-center rounded-md bg-purple-50 px-1.5 py-0.5 text-[11px] font-medium text-purple-700">
                              Cleaner
                            </span>
                          )}
                          {!emp.isActive && (
                            <span className="inline-flex items-center rounded-md bg-gray-100 px-1.5 py-0.5 text-[11px] font-medium text-gray-600">
                              Inactive
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <div
                          className="inline-flex flex-wrap gap-1.5"
                          role="group"
                          aria-label={`Beverage choice for ${emp.name}`}
                        >
                          {DRINK_OPTIONS.map((opt) => {
                            const isSelected = currentDrink === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                disabled={isSaving}
                                aria-pressed={isSelected}
                                onClick={() =>
                                  handleUpdatePreference(emp, {
                                    teaOrBlackCoffee: opt.value,
                                    sugar:
                                      opt.value === "none"
                                        ? 0
                                        : emp.preference &&
                                            emp.preference.teaOrBlackCoffee !==
                                              "none"
                                          ? emp.preference.sugar
                                          : 1,
                                  })
                                }
                                className={`min-h-8 rounded-lg border px-3 py-1 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 ${
                                  isSelected
                                    ? opt.value === "tea"
                                      ? "border-amber-500 bg-amber-50 text-amber-900 ring-1 ring-amber-500/30"
                                      : opt.value === "black_coffee"
                                        ? "border-stone-700 bg-stone-800 text-white"
                                        : "border-gray-400 bg-gray-200 text-gray-800"
                                    : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        {currentDrink === "tea" ||
                        currentDrink === "black_coffee" ? (
                          <div
                            className="flex flex-wrap items-center gap-1.5"
                            role="group"
                            aria-label={`Sugar level for ${emp.name}`}
                          >
                            {SUGAR_PRESETS.map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                disabled={isSaving}
                                aria-pressed={currentSugar === preset}
                                onClick={() =>
                                  handleUpdatePreference(emp, {
                                    teaOrBlackCoffee: currentDrink,
                                    sugar: preset,
                                  })
                                }
                                className={`min-h-8 min-w-8 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 ${
                                  currentSugar === preset
                                    ? "border-blue-600 bg-blue-600 text-white"
                                    : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                                }`}
                              >
                                {preset}
                              </button>
                            ))}
                            <div className="ml-1 inline-flex items-center rounded-lg border border-gray-200 bg-white">
                              <button
                                type="button"
                                disabled={isSaving || currentSugar <= 0}
                                aria-label={`Decrease sugar for ${emp.name}`}
                                onClick={() =>
                                  handleUpdatePreference(emp, {
                                    teaOrBlackCoffee: currentDrink,
                                    sugar: Math.max(0, currentSugar - 1),
                                  })
                                }
                                className="p-1.5 text-gray-500 hover:text-gray-800 disabled:opacity-30 cursor-pointer"
                              >
                                <Minus size={13} />
                              </button>
                              <span className="px-1.5 text-xs font-medium text-gray-700 min-w-[54px] text-center">
                                {formatSugarLabel(currentSugar)}
                              </span>
                              <button
                                type="button"
                                disabled={isSaving || currentSugar >= 10}
                                aria-label={`Increase sugar for ${emp.name}`}
                                onClick={() =>
                                  handleUpdatePreference(emp, {
                                    teaOrBlackCoffee: currentDrink,
                                    sugar: Math.min(10, currentSugar + 1),
                                  })
                                }
                                className="p-1.5 text-gray-500 hover:text-gray-800 disabled:opacity-30 cursor-pointer"
                              >
                                <Plus size={13} />
                              </button>
                            </div>
                          </div>
                        ) : currentDrink === "none" ? (
                          <span className="text-xs text-gray-400">
                            No beverage
                          </span>
                        ) : (
                          <span className="text-xs text-gray-400">
                            Select a drink first
                          </span>
                        )}
                      </td>

                      <td className="px-6 py-4 text-right">
                        {emp.preference ? (
                          <button
                            type="button"
                            disabled={isSaving}
                            aria-label={`Clear preference for ${emp.name}`}
                            onClick={() => handleUpdatePreference(emp, null)}
                            className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-gray-500 hover:bg-gray-100 hover:text-gray-800 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <RotateCcw size={13} />
                            Clear
                          </button>
                        ) : (
                          <span className="text-xs text-gray-300">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {filteredStaff.length === 0 && (
              <div className="py-12 text-center">
                <Coffee className="mx-auto h-10 w-10 text-gray-300" />
                <h2 className="mt-2 text-sm font-semibold text-gray-900">
                  No matching employees
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Try adjusting your search or filter selection.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
