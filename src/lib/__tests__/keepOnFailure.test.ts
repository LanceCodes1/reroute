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

  it("a server error is not a network failure: it still goes to the error page", async () => {
    await expect(
      keepOnFailure(
        async () => {
          throw Object.assign(new Error("An error occurred in the Server Components render."), { digest: "123" });
        },
        () => "failed",
      ),
    ).rejects.toThrow("Server Components");
  });

  it("the message never claims nothing was saved, and says what to do next", () => {
    expect(offlineMessage("Send report")).toBe(
      "Couldn't reach Reroute, so this may not have been saved. Check your connection, then press Send report again.",
    );
    // A program save can't be deduplicated, so a navigator checks the list before pressing again.
    expect(offlineMessage("Add program", "the program list")).toBe(
      "Couldn't reach Reroute, so this may not have been saved. Check your connection and the program list, then press Add program again if it isn't there.",
    );
  });
});
