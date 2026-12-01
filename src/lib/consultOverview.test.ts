import { describe, expect, it } from "vitest";
import { buildConsultOverviewSource, orderClinicalRows, summaryMatchesSource } from "./consultOverview";

describe("consult overview retention", () => {
  it("retains every original clinical field and complete result objects", () => {
    const record = { patient_name: "James", patient_surname: "Thornton", patient_id_number: "TEST-1", age: 64, sex: "Male", ward: "Medical", diagnosis: "Pneumonia", firm: "Respiratory", caring_team: "ID", consult_date: "2026-12-01", consult_time: "09:15", status: "pending", tags: ["urgent"], reason: "Fever", pmh: "Diabetes", hpc: "Three days of fever", parameters: "SpO2 92%", examination: "Crackles", impression: "Possible pneumonia", plan: "Await cultures", reviewer_name: "Adrian Fenech", reviewer_reg: "4895", reviewer_title: "HST", investigations: [{ name: "CRP", value: "45 mg/L", date: "2026-12-01", time: "10:20" }], microbiology: [{ specimen: "Blood", organisms: "E. coli", sensitivities: { meropenem: "S" }, status: "final" }], radiology: [{ type: "CXR", result: "Consolidation", status: "abnormal" }], antibiotic_timeline: [{ antibiotic: "Ceftriaxone", start: "2026-12-01", end: "Ongoing" }], updates: [{ text: "Improving", date: "2026-12-01", time: "14:00" }] };
    expect(buildConsultOverviewSource(record)).toEqual(record);
  });
  it("retains same-day results separately and orders by collection time", () => {
    const rows = [{ name: "CRP", value: "20", date: "2026-12-01", time: "14:00" }, { name: "CRP", value: "30", date: "2026-12-01", time: "08:00" }];
    expect(orderClinicalRows(rows)).toEqual([rows[1], rows[0]]);
  });
  it("invalidates AI text after an added, edited or deleted update", () => {
    const original = buildConsultOverviewSource({ updates: [{ text: "Initial review" }] });
    const summary = { source: JSON.stringify(original) };
    expect(summaryMatchesSource(summary, original)).toBe(true);
    for (const updates of [[{ text: "Initial review" }, { text: "New review" }], [{ text: "Edited review" }], []]) {
      expect(summaryMatchesSource(summary, buildConsultOverviewSource({ updates }))).toBe(false);
    }
  });
  it("invalidates AI text when investigation results change", () => {
    const source = buildConsultOverviewSource({ investigations: [{ name: "CRP", value: "30" }] });
    expect(summaryMatchesSource({ source: JSON.stringify(source) }, buildConsultOverviewSource({ investigations: [{ name: "CRP", value: "15" }] }))).toBe(false);
  });
});