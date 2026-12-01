import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import ConsultPatientProfile from "./ConsultPatientProfile";

const mocks = vi.hoisted(() => ({
  update: vi.fn(),
  canWriteConsults: true,
  existing: { id: "prior", text: "Initial review", date: "2026-12-01", time: "09:00" },
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({
  select: () => ({ eq: () => ({ single: async () => ({ data: { id: "consult-1", patient_name: "Example", updates: [mocks.existing] }, error: null }) }) }),
  update: mocks.update,
}) } }));
vi.mock("@/hooks/useUserRole", () => ({ useUserRole: () => ({ permissions: { canWrite: true, canWriteConsults: mocks.canWriteConsults } }) }));
vi.mock("@/components/AppHeader", () => ({ default: ({ left, right }: any) => <header>{left}{right}</header> }));
vi.mock("@/components/consult/ScanConsultResultsDialog", () => ({ default: () => null }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

async function openProfile() {
  render(<MemoryRouter initialEntries={["/consults/consult-1/profile"]}><Routes><Route path="/consults/:id/profile" element={<ConsultPatientProfile />} /></Routes></MemoryRouter>);
  await screen.findByRole("button", { name: "Print" });
}

beforeEach(() => {
  mocks.canWriteConsults = true;
  mocks.update.mockReset().mockReturnValue({ eq: async () => ({ error: null }) });
});
afterEach(cleanup);

describe("existing consult updates", () => {
  it("adds an update while retaining the previously entered update", async () => {
    await openProfile();
    fireEvent.click(screen.getByRole("button", { name: "Add Update" }));
    fireEvent.change(screen.getByLabelText("Clinical update"), { target: { value: "Follow-up review" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Update" }));
    await waitFor(() => expect(mocks.update).toHaveBeenCalledWith({ updates: [expect.objectContaining({ text: "Follow-up review" }), mocks.existing] }));
    const savedHistory = within(screen.getByRole("tabpanel", { name: "Updates" }));
    expect(savedHistory.getByText("Follow-up review")).toBeInTheDocument();
    expect(savedHistory.getByText("Initial review")).toBeInTheDocument();
  });

  it("cancels a draft without changing the consult", async () => {
    await openProfile();
    fireEvent.click(screen.getByRole("button", { name: "Add Update" }));
    fireEvent.change(screen.getByLabelText("Clinical update"), { target: { value: "Discarded review" } });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("keeps the consult update draft open if saving fails", async () => {
    mocks.update.mockReturnValue({ eq: async () => ({ error: new Error("Save failed") }) });
    await openProfile();
    fireEvent.click(screen.getByRole("button", { name: "Add Update" }));
    fireEvent.change(screen.getByLabelText("Clinical update"), { target: { value: "Retry this review" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Update" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Save Update" })).toBeEnabled());
    expect(screen.getByLabelText("Clinical update")).toHaveValue("Retry this review");
  });

  it("does not allow consult updates for read-only consult roles", async () => {
    mocks.canWriteConsults = false;
    await openProfile();
    expect(screen.queryByRole("button", { name: "Add Update" })).not.toBeInTheDocument();
  });
});