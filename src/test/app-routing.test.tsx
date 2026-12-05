import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { fireEvent, render, screen } from "@testing-library/react";
import { Route as IndexRoute } from "@/routes/index";
import { describe, expect, it, vi } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });
});

vi.mock("@/features/tutor/api", () => ({ isApiConfigured: false, tutorApi: {} }));

it("opens the active tutor from a minimal welcome and keeps the lesson requirements available", () => {
  const Index = IndexRoute.options.component!;
  render(<Index />);
  expect(screen.getByRole("heading", { name: "Your AI Learning Companion." })).toBeVisible();
  expect(screen.queryByRole("log")).toBeNull();
  expect(screen.queryByText("Target")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Begin Learning" }));
  expect(screen.getByRole("log")).toBeVisible();
  expect(screen.getByText("31", { selector: "strong" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Concept Card" })).toBeVisible();
  const summary = screen.getByText("What to include");
  const details = summary.closest("details");
  expect(details).not.toHaveAttribute("open");
  expect(details?.querySelectorAll("li")).toHaveLength(5);
  expect(screen.queryByText("Animated dry run")).toBeNull();
});
