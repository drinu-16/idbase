export const DASHBOARD_CARDS_STORAGE_KEY = "dashboard-visible-cards";

export const dashboardCardLabels = {
  consults: "Consults",
  tasks: "Tasks",
  outpatients: "Outpatients",
  patients: "Patient List",
} as const;

export type DashboardCardKey = keyof typeof dashboardCardLabels;
export type DashboardCardVisibility = Record<DashboardCardKey, boolean>;

export const defaultDashboardCardVisibility: DashboardCardVisibility = {
  consults: true,
  tasks: true,
  outpatients: true,
  patients: true,
};

export function readDashboardCardVisibility(
  storage: Pick<Storage, "getItem">,
): DashboardCardVisibility {
  const stored = storage.getItem(DASHBOARD_CARDS_STORAGE_KEY);
  if (!stored) return { ...defaultDashboardCardVisibility };

  try {
    const parsed: unknown = JSON.parse(stored);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ...defaultDashboardCardVisibility };
    }

    const saved = parsed as Record<string, unknown>;
    return Object.fromEntries(
      Object.keys(defaultDashboardCardVisibility).map((key) => [
        key,
        typeof saved[key] === "boolean"
          ? saved[key]
          : defaultDashboardCardVisibility[key as DashboardCardKey],
      ]),
    ) as DashboardCardVisibility;
  } catch {
    return { ...defaultDashboardCardVisibility };
  }
}

export function writeDashboardCardVisibility(
  storage: Pick<Storage, "setItem">,
  visibility: DashboardCardVisibility,
) {
  storage.setItem(DASHBOARD_CARDS_STORAGE_KEY, JSON.stringify(visibility));
}
