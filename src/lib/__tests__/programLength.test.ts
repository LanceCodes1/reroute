import { describe, expect, it } from "vitest";
import { SEED_PROGRAMS } from "@/data/seedData";
import { programLengthMonths } from "@/lib/projection/programLength";
import { seedProjection } from "./ariFixtures";

// U46: the one program-length rule, shared by projectPath and Build my stack (never copied).
describe("programLengthMonths: one shared rule (the same one projectPath uses)", () => {
  it("a program's length in months is its days over the average month, rounded up", () => {
    expect(programLengthMonths({ pathType: "PAID_PROGRAM", durationDays: 56 })).toBe(2);
    expect(programLengthMonths({ pathType: "TRAINING", durationDays: 182 })).toBe(6);
    expect(programLengthMonths({ pathType: "PAID_PROGRAM", durationDays: 365 })).toBe(12); // exactly 12, no float creep
    expect(programLengthMonths({ pathType: null, durationDays: 30 })).toBe(1); // no type = a paid program
  });

  it("a job is ongoing; a missing or impossible length is unknown", () => {
    expect(programLengthMonths({ pathType: "JOB", durationDays: null })).toBe("job");
    expect(programLengthMonths({ pathType: "PAID_PROGRAM", durationDays: null })).toBeNull();
    expect(programLengthMonths({ pathType: "TRAINING", durationDays: 0 })).toBeNull();
  });

  it("agrees with projectPath for every seed program: a program's months after its length are no longer program pay", () => {
    const active = SEED_PROGRAMS.filter((p) => p.status === "active");
    const paths = seedProjection(active.map((p) => p.id)).paths;
    for (const p of active) {
      const len = programLengthMonths(p);
      expect(paths.find((x) => x.programId === p.id), p.id).toBeDefined();
      if (len === "job") expect(p.pathType, p.id).toBe("JOB");
      else if (typeof len === "number") expect(len, p.id).toBe(Math.ceil(p.durationDays! / (365 / 12) - 1e-9));
      else expect(p.durationDays ?? 0, p.id).toBeLessThan(1);
    }
  });
});

