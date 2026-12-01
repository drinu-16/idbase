export type ConsultRecord = Record<string, unknown>;

export const consultOverviewFields = [
  ["patient_name", "Name"], ["patient_surname", "Surname"], ["patient_id_number", "Patient ID"],
  ["age", "Age"], ["sex", "Sex"], ["ward", "Ward"], ["diagnosis", "Diagnosis"],
  ["firm", "Firm"], ["caring_team", "Caring team"], ["consult_date", "Consult date"],
  ["consult_time", "Consult time"], ["status", "Status"], ["tags", "Tags"],
  ["reason", "Reason for referral"], ["pmh", "Past medical history"],
  ["hpc", "History of presenting complaint"], ["parameters", "Observations / parameters"],
  ["examination", "Examination"], ["impression", "Clinical impression"], ["plan", "Management plan"],
  ["reviewer_name", "Reviewer"], ["reviewer_reg", "Registration number"], ["reviewer_title", "Title / grade"],
  ["investigations", "Investigations"], ["microbiology", "Microbiology"], ["radiology", "Radiology"],
  ["antibiotic_timeline", "Antibiotic timeline"], ["updates", "Clinical updates"],
] as const;

// A lossless clinical snapshot, excluding internal IDs and other non-clinical metadata.
export function buildConsultOverviewSource(consult: ConsultRecord): ConsultRecord {
  return Object.fromEntries(consultOverviewFields.map(([field]) => [field, consult[field] ?? null]));
}

export function formatClinicalValue(value: unknown): string {
  if (value == null || value === "") return "—";
  if (Array.isArray(value)) return value.map(formatClinicalValue).join("\n");
  if (typeof value === "object") return Object.entries(value).map(([key, item]) => `${key.replace(/_/g, " ")}: ${formatClinicalValue(item)}`).join("\n");
  return String(value);
}

export function orderClinicalRows(value: unknown): ConsultRecord[] {
  if (!Array.isArray(value)) return [];
  return value.filter((row): row is ConsultRecord => row !== null && typeof row === "object" && !Array.isArray(row))
    .map((row, index) => ({ row, index }))
    .sort((a, b) => `${a.row.date ?? ""} ${a.row.time ?? ""}`.localeCompare(`${b.row.date ?? ""} ${b.row.time ?? ""}`) || a.index - b.index)
    .map(({ row }) => row);
}

export function summaryMatchesSource(summary: { source: string } | null, source: ConsultRecord): boolean {
  return summary?.source === JSON.stringify(source);
}