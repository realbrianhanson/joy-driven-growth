import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Dashboard from "@/pages/Dashboard";

const state = vi.hoisted(() => ({
  edit: true, empty: false,
  approve: vi.fn(),
}));
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ profile: { full_name: "Sam Davis" } }) }));
vi.mock("@/hooks/use-workspace", () => ({ useWorkspace: () => ({ canEdit: state.edit }) }));
vi.mock("@/hooks/use-walls", () => ({ useWalls: () => ({ data: [] }) }));
vi.mock("@/hooks/use-widgets", () => ({ useWidgets: () => ({ data: [] }) }));
vi.mock("@/hooks/use-forms", () => ({
  useForms: () => ({
    data: [
      { id: "draft", name: "Draft", slug: "draft", is_published: false },
      { id: "one", name: "First", slug: "first", is_published: true },
      { id: "two", name: "Second", slug: "second", is_published: true },
    ],
  }),
}));
vi.mock("@/hooks/use-dashboard", () => ({ useDashboard: () => ({ drivers: [], revenueThisMonth: 0 }) }));
vi.mock("@/hooks/use-testimonials", () => ({
  useTestimonials: () => ({
    data: state.empty ? [] : [
      { id: "1", author_name: "Kim", content: "Test entry", status: "pending", consent_given: true },
      { id: "2", author_name: "Tim", content: "Test entry", status: "pending", consent_given: false },
      { id: "3", author_name: "Tess Smith", content: "Test entry", status: "approved", consent_given: true, display_preference: "anonymous" },
    ],
  }),
  useSetTestimonialStatus: () => ({ mutate: state.approve }),
}));

function showDashboard() {
  render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><Dashboard /></MemoryRouter>);
}

describe("Dashboard controls", () => {
  beforeEach(() => {
    state.edit = true;
    state.empty = false;
    state.approve.mockReset();
  });

  it("offers only live forms and changes the invitation when the owner switches forms", () => {
    state.empty = true;
    showDashboard();
    expect(screen.queryByRole("option", { name: "Draft" })).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox", { name: "Collection form" }), { target: { value: "two" } });
    expect(screen.getByRole("link", { name: "Open form in a new tab" })).toHaveAttribute("href", expect.stringMatching(/\/collect\/second$/));
  });

  it("checks permission before offering quick approval, and masks names in approved previews", () => {
    showDashboard();
    expect(screen.getByText("Anonymous")).toBeInTheDocument();
    expect(screen.queryByText("Tess Smith")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Check permission" })).toHaveAttribute("href", "/dashboard/testimonials/2");
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(state.approve).toHaveBeenCalledWith({ ids: ["1"], status: "approved" }, expect.any(Object));
  });

  it("keeps review and creation controls out of the viewer workspace", () => {
    state.edit = false;
    showDashboard();
    expect(screen.queryByRole("button", { name: /Approve|Add testimonial|Import CSV|Copy link/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Create content|Build a wall|Create a widget/ })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View widgets" })).toHaveAttribute("href", "/dashboard/widgets");
  });
});
