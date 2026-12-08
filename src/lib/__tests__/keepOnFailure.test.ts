import { describe, expect, it } from "vitest";
import { redirect } from "next/navigation";
import { keepOnFailure, offlineMessage } from "@/lib/keepOnFailure";

// U42: a request that never reaches the server (offline, blocked, dropped) ends in a message on the form, not the error page.
describe("keepOnFailure", () => {
  it("passes a normal result through", async () => {
    expect(await keepOnFailure(async () => "saved", () => "failed")).toBe("saved");
  });

  it("a thrown network error becomes the fallback state", async () => {
    const out = await keepOnFailure(
      async () => {
        throw new TypeError("Failed to fetch");
      },
      () => ({ message: "kept" }),
    );
    expect(out).toEqual({ message: "kept" });
  });

  it("Next's redirect still goes through (it is not a failure)", async () => {
    await expect(
      keepOnFailure(
        async () => redirect("/navigator?saved=created"),
        () => "failed",
      ),
    ).rejects.toMatchObject({ digest: expect.stringContaining("NEXT_REDIRECT") });
  });

  it("the message says nothing was saved and what to press next", () => {
    expect(offlineMessage("Add program")).toBe(
      "Couldn't reach Reroute, so nothing was saved. Check your connection, then press Add program again.",
    );
    expect(offlineMessage("Send report")).toBe(
      "Couldn't reach Reroute, so nothing was saved. Check your connection, then press Send report again.",
    );
  });
});
