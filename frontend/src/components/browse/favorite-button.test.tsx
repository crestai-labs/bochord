import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link, MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { api } from "@/api";
import { TooltipProvider } from "@/components/ui/tooltip";
import { FavoriteButton, FavoriteMark } from "./favorite-button";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function Where() {
  return <output aria-label="Path">{useLocation().pathname}</output>;
}

it("sends one request for presses while it waits, opens nothing, and shows the new state", async () => {
  const user = userEvent.setup();
  let favorite = false;
  vi.spyOn(api, "listFavorites").mockImplementation(
    async () =>
      ({
        items: favorite ? [{ resource_type: "document", resource_id: "doc_1" }] : [],
      }) as never,
  );
  let answer!: () => void;
  const put = vi
    .spyOn(api, "putFavorite")
    .mockImplementation(
      () => new Promise((resolve) => (answer = () => resolve(undefined as never))),
    );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TooltipProvider>
        <MemoryRouter>
          <Link to="/app/d/doc_1">
            Plan
            <FavoriteButton resourceType="document" resourceId="doc_1" className="" />
          </Link>
          <Where />
        </MemoryRouter>
      </TooltipProvider>
    </QueryClientProvider>,
  );

  const add = await screen.findByRole("button", { name: "Add to favorites" });
  expect(add).toHaveAttribute("aria-pressed", "false");
  await user.click(add);
  const busy = await screen.findByRole("button", {
    name: "Add to favorites",
    busy: true,
  });
  await user.click(busy);
  expect(put).toHaveBeenCalledOnce();
  expect(screen.getByLabelText("Path")).toHaveTextContent("/");
  expect(screen.getByLabelText("Path")).not.toHaveTextContent("doc_1");

  favorite = true;
  answer();
  const remove = await screen.findByRole("button", { name: "Remove from favorites" });
  expect(remove).not.toHaveAttribute("aria-busy");
  // A favorite shows a filled star.
  expect(remove).toHaveAttribute("aria-pressed", "true");
  expect(remove.querySelector("svg")).toHaveClass("fill-current");
});

it("takes no press when the favorites did not load, so that a failed list never reads as not a favorite", async () => {
  const favorites = vi.spyOn(api, "listFavorites").mockRejectedValue(new Error("503"));
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <TooltipProvider>
        <FavoriteButton
          resourceType="document"
          resourceId="doc_1"
          favorite={false}
          className=""
        />
      </TooltipProvider>
    </QueryClientProvider>,
  );
  await vi.waitFor(() => expect(favorites).toHaveBeenCalled());
  await vi.waitFor(() =>
    expect(screen.getByRole("button", { name: "Add to favorites" })).toBeDisabled(),
  );
});

it("removes the favorite on a press of a filled star", async () => {
  const user = userEvent.setup();
  vi.spyOn(api, "listFavorites").mockResolvedValue({
    items: [{ resource_type: "folder", resource_id: "fld_1" }],
  });
  const del = vi.spyOn(api, "deleteFavorite").mockResolvedValue(undefined as never);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TooltipProvider>
        <FavoriteButton resourceType="folder" resourceId="fld_1" className="" />
      </TooltipProvider>
    </QueryClientProvider>,
  );
  await user.click(
    await screen.findByRole("button", { name: "Remove from favorites" }),
  );
  expect(del).toHaveBeenCalledWith("folder", "fld_1");
});

it("marks a favorite with a filled star", () => {
  render(<FavoriteMark />);
  expect(screen.getByRole("img", { name: "Favorite" })).toHaveClass("fill-current");
});
