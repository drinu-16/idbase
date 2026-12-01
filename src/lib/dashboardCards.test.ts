import { describe, expect, it } from "vitest";
import {
  DASHBOARD_CARDS_STORAGE_KEY,
  defaultDashboardCardVisibility,
  readDashboardCardVisibility,
  writeDashboardCardVisibility,
} from "./dashboardCards";

describe("dashboard card visibility", () => {
  it("shows Consults, Tasks, Outpatients and Patient List by default", () => {
    expect(readDashboardCardVisibility(localStorage)).toEqual({
      consults: true,
      tasks: true,
      outpatients: true,
      patients: true,
    });
  });

  it("keeps cards hidden when their saved value is false", () => {
    localStorage.setItem(
      DASHBOARD_CARDS_STORAGE_KEY,
      JSON.stringify({ consults: false, tasks: true, outpatients: false, patients: true }),
    );

    expect(readDashboardCardVisibility(localStorage)).toEqual({
      consults: false,
      tasks: true,
      outpatients: false,
      patients: true,
    });
  });

  it("saves and restores the chosen cards", () => {
    const visibility = { consults: true, tasks: false, outpatients: true, patients: false };
    writeDashboardCardVisibility(localStorage, visibility);

    expect(readDashboardCardVisibility(localStorage)).toEqual(visibility);
  });

  it("uses all defaults when saved preferences are invalid", () => {
    localStorage.setItem(DASHBOARD_CARDS_STORAGE_KEY, "not-json");
    expect(readDashboardCardVisibility(localStorage)).toEqual(defaultDashboardCardVisibility);
  });
});
