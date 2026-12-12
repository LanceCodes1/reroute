import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PathChart } from "@/components/PathChart";
import { STOPS_LANE_LABEL } from "@/lib/pathChart/stopLabels";

// Dec 11 (Lance): the chart's "Stops" row label becomes "Where people stopped", on one line, inside the chart.
describe("Path chart stops lane label", () => {
  it("1. reads exactly 'Where people stopped'", () => {
    expect(STOPS_LANE_LABEL).toBe("Where people stopped");
  });

  it("2. the chart prints it once, as one line of text, and no longer says 'Stops'", () => {
    const html = renderToStaticMarkup(createElement(PathChart, { paths: [], pathTypes: {} }));
    expect(html.match(/>Where people stopped<\/text>/g)).toHaveLength(1);
    expect(html).not.toMatch(/>Stops<\/text>/);
    expect(html).not.toMatch(/<tspan[^>]*>Where people/);
  });
});
