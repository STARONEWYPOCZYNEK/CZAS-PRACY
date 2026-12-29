"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin/require-admin";

/**
 * Cofa zatwierdzone rozliczenie (np. po pomyłce w stawce): odblokowuje wpisy,
 * usuwa rozliczenie i przenosi do „Rozliczenie” z tym samym pracownikiem i okresem.
 */
export async function undoSettlement(settlementId: string): Promise<{ error: string }> {
  const { supabase } = await requireAdmin();

  const { data: settlement } = await supabase
    .from("settlements")
    .select("employee_id, period_from, period_to")
    .eq("id", settlementId)
    .maybeSingle();

  if (!settlement) return { error: "Nie znaleziono rozliczenia. Odśwież stronę." };

  const { data: unlocked, error: unlockError } = await supabase
    .from("time_entries")
    .update({ settlement_id: null })
    .eq("settlement_id", settlementId)
    .select("id");

  if (unlockError) return { error: "Nie udało się cofnąć rozliczenia" };

  const { error: deleteError } = await supabase.from("settlements").delete().eq("id", settlementId);

  if (deleteError) {
    // Bez tego wpisy dałoby się rozliczyć drugi raz, mimo że stare rozliczenie zostało.
    const { error: relockError } = await supabase
      .from("time_entries")
      .update({ settlement_id: settlementId })
      .in(
        "id",
        (unlocked ?? []).map((e) => e.id),
      );
    return {
      error: relockError
        ? "Cofanie przerwane w połowie — nie zatwierdzaj tego okresu ponownie i skontaktuj się z pomocą techniczną."
        : "Nie udało się cofnąć rozliczenia",
    };
  }

  revalidatePath("/admin/rozliczenie");
  revalidatePath("/admin/wpisy");
  revalidatePath("/admin/rozliczone");

  const query = new URLSearchParams({
    employeeId: settlement.employee_id,
    from: settlement.period_from,
    to: settlement.period_to,
  });
  redirect(`/admin/rozliczenie?${query}`);
}
