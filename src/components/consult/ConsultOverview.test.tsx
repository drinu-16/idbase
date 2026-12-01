import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ConsultOverview from "./ConsultOverview";

const invoke = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke } } }));
const original = { patient_name: "James", hpc: "Three days of fever", investigations: [{ name: "CRP", value: "45 mg/L" }], updates: [{ text: "Initial review", date: "2026-12-01", time: "09:00" }] };
beforeEach(() => { invoke.mockReset(); vi.spyOn(window, "confirm").mockReturnValue(true); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("AI clinical synthesis", () => {
  it("sends nothing if online processing consent is declined", () => {
    vi.mocked(window.confirm).mockReturnValue(false);
    render(<ConsultOverview consult={original} canGenerate />);
    fireEvent.click(screen.getByRole("button", { name: "Prepare AI summary" }));
    expect(invoke).not.toHaveBeenCalled();
  });
  it("uses the full record and hides stale synthesis after a saved update", async () => {
    invoke.mockResolvedValue({ data: { content: "Professional initial synthesis" }, error: null });
    const view = render(<ConsultOverview consult={original} canGenerate />);
    fireEvent.click(screen.getByRole("button", { name: "Prepare AI summary" }));
    await screen.findByText("Professional initial synthesis");
    expect(invoke).toHaveBeenCalledWith("generate-consult-overview", { body: { consult: expect.objectContaining(original) } });
    const next = { ...original, updates: [...original.updates, { text: "Patient improving", date: "2026-12-01", time: "14:00" }] };
    view.rerender(<ConsultOverview consult={next} canGenerate />);
    expect(screen.queryByText("Professional initial synthesis")).not.toBeInTheDocument();
    expect(screen.getByText("Initial review")).toBeInTheDocument();
    expect(screen.getByText("Patient improving")).toBeInTheDocument();
    expect(screen.getByText("45 mg/L")).toBeInTheDocument();
    expect(invoke).toHaveBeenCalledTimes(1);
  });
  it("retains all original details on an AI failure and does not replay automatically", async () => {
    invoke.mockResolvedValue({ data: null, error: new Error("Service unavailable") });
    render(<ConsultOverview consult={original} canGenerate />);
    fireEvent.click(screen.getByRole("button", { name: "Prepare AI summary" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Prepare AI summary" })).toBeEnabled());
    expect(screen.getByText("Three days of fever")).toBeInTheDocument();
    expect(screen.getByText("Initial review")).toBeInTheDocument();
    expect(screen.getByText("45 mg/L")).toBeInTheDocument();
    expect(invoke).toHaveBeenCalledTimes(1);
  });
});