import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { Walkthrough } from "./Walkthrough";
import { ExampleWall } from "./ExampleWall";

describe("Interactive landing page", () => {
  it("previews the visitor's words, resets the sample and requires re-approval after edits", () => {
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Walkthrough signedIn={false} />
      </MemoryRouter>,
    );
    const edit = (value: string) => fireEvent.change(screen.getByRole("textbox"), { target: { value } });
    const click = (name: RegExp) => fireEvent.click(screen.getByRole("button", { name }));
    edit("   ");
    expect(screen.getByRole("button", { name: /Send to demo/ })).toBeDisabled();
    edit("My very own sample");
    click(/Send to demo/);
    click(/Approve & preview/);
    click(/^Dark$/);
    expect(screen.getByRole("button", { name: "Dark" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(/My very own sample/)).toBeVisible();
    expect(screen.getByRole("link")).toHaveAttribute("href", "/signup");
    click(/Ask with one link/);
    edit("Another version");
    click(/Give the story/);
    expect(screen.getByText(/Your preview starts/)).toBeVisible();
    expect(screen.queryByRole("link")).toBeNull();
    click(/Reset/);
    expect(screen.getByRole("textbox")).not.toHaveValue("Another version");
  });

  it("cycles through clearly labeled examples in both directions", () => {
    render(<ExampleWall />);
    const previous = screen.getByRole("button", { name: "Previous example" });
    const next = screen.getByRole("button", { name: "Next example" });
    fireEvent.click(previous);
    expect(screen.getByText(/Example 3 of 3/)).toBeVisible();
    fireEvent.click(next);
    expect(screen.getByText(/Example 1 of 3/)).toBeVisible();
  });
});
