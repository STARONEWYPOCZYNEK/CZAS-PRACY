import { beforeEach, describe, expect, it, vi } from "vitest";
import { undoSettlement } from "./actions";

const calls: string[] = [];
let deleteFails = false;

const settlement = { employee_id: "emp-1", period_from: "2026-12-01", period_to: "2026-12-15" };

const supabase = {
  from: (table: string) => ({
    select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: settlement }) }) }),
    update: (values: { settlement_id: string | null }) => ({
      eq: () => ({
        select: async () => {
          calls.push(`${table}:unlock`);
          return { data: [{ id: "a" }, { id: "b" }], error: null };
        },
      }),
      in: async (_column: string, ids: string[]) => {
        calls.push(`${table}:relock:${values.settlement_id}:${ids.join(",")}`);
        return { error: null };
      },
    }),
    delete: () => ({
      eq: async () => {
        calls.push(`${table}:delete`);
        return { error: deleteFails ? { message: "x" } : null };
      },
    }),
  }),
};

vi.mock("@/lib/admin/require-admin", () => ({ requireAdmin: async () => ({ supabase }) }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    calls.push(`redirect:${url}`);
  },
}));

describe("undoSettlement", () => {
  beforeEach(() => {
    calls.length = 0;
    deleteFails = false;
  });

  it("unlocks entries, deletes the settlement and opens the same period again", async () => {
    await undoSettlement("s-1");

    expect(calls).toEqual([
      "time_entries:unlock",
      "settlements:delete",
      "redirect:/admin/rozliczenie?employeeId=emp-1&from=2026-12-01&to=2026-12-15",
    ]);
  });

  it("locks the entries back when the settlement cannot be deleted", async () => {
    deleteFails = true;

    const result = await undoSettlement("s-1");

    expect(result).toEqual({ error: "Nie udało się cofnąć rozliczenia" });
    expect(calls).toEqual(["time_entries:unlock", "settlements:delete", "time_entries:relock:s-1:a,b"]);
  });
});
