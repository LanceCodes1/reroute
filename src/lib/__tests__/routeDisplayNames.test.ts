import { describe, expect, it } from "vitest";
import { SAMPLE_ROUTES } from "@/lib/routes/sampleRoutes";
import { ROUTE_DISPLAY_NAMES, routeDisplayName } from "@/lib/routes/displayNames";

describe("route display names (U21)", () => {
  it("1. maps each route id to its new display name", () => {
    expect(ROUTE_DISPLAY_NAMES).toEqual({
      "stipend-chaser": "Short-term income",
      "slow-and-steady": "Steady training",
      "smart-stacker": "Combined pathway",
    });
  });

  it("2. route ids are unchanged, and every sample route has a display name", () => {
    expect(SAMPLE_ROUTES.map((r) => r.id)).toEqual(["stipend-chaser", "slow-and-steady", "smart-stacker"]);
    expect(SAMPLE_ROUTES.map(routeDisplayName)).toEqual(["Short-term income", "Steady training", "Combined pathway"]);
  });

  it("3. an unknown route id falls back to its own name", () => {
    expect(routeDisplayName({ ...SAMPLE_ROUTES[0], id: "other", name: "Other road" })).toBe("Other road");
  });
});
