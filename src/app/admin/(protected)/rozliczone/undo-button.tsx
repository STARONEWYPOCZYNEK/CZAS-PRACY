"use client";

import { useState, useTransition } from "react";
import { undoSettlement } from "./actions";

export function UndoButton({ settlementId }: { settlementId: string }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function undo() {
    setError(null);
    startTransition(async () => {
      const result = await undoSettlement(settlementId);
      if (result?.error) setError(result.error);
    });
  }

  if (!confirming) {
    return (
      <button onClick={() => setConfirming(true)} className="ml-3 text-red-600 underline">
        Cofnij
      </button>
    );
  }

  return (
    <div className="mt-2 flex max-w-xs flex-col gap-2 rounded-lg bg-amber-50 p-3 whitespace-normal ring-1 ring-amber-200">
      <span className="font-medium text-amber-800">
        Cofnąć rozliczenie? Wpisy wrócą do „Rozliczenie”, a stary raport przestanie obowiązywać.
      </span>
      <div className="flex gap-2">
        <button
          onClick={undo}
          disabled={isPending}
          className="rounded bg-red-600 px-3 py-1.5 text-white disabled:opacity-50"
        >
          Tak, cofnij
        </button>
        <button
          onClick={() => setConfirming(false)}
          disabled={isPending}
          className="rounded bg-white px-3 py-1.5 ring-1 ring-gray-300"
        >
          Anuluj
        </button>
      </div>
      {error && (
        <span className="font-medium text-red-600" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
