import { describe, expect, it } from "vitest";
import { isHere } from "../offerHere";

// Lance, Dec 15: never show an offer that goes to the page the person is already on.
describe("isHere", () => {
  it("same path and search", () => {
    expect(isHere("/compare?ids=a,b", "/compare", "?ids=a,b")).toBe(true);
    expect(isHere("/programs", "/programs", "")).toBe(true);
  });
  it("encoded commas count as the same address", () => {
    expect(isHere("/compare?ids=a,b", "/compare", "?ids=a%2Cb")).toBe(true);
  });
  it("a different set, page or no href is not here", () => {
    expect(isHere("/compare?ids=a,c", "/compare", "?ids=a,b")).toBe(false);
    expect(isHere("/programs", "/compare", "?ids=a,b")).toBe(false);
    expect(isHere(null, "/programs", "")).toBe(false);
  });
});
