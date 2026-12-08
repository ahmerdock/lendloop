import { useState, type FormEvent } from "react";
import { useMutation } from "convex/react";
import { api } from "@convex/_generated/api";
import useAsyncAction from "@/hooks/use-async-action";
import { todayIso } from "@/lib/format";
import type { IBorrowTarget } from "../../browse-tools.interface";

const useBorrowForm = (tool: IBorrowTarget, onDone: () => void) => {
  const request = useMutation(api.loans.request);
  const { busy, error, run } = useAsyncAction();
  const today = todayIso();
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [note, setNote] = useState("");

  const onStartChange = (value: string) => {
    setStartDate(value);
    if (endDate < value) setEndDate(value);
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    // The server re-validates everything (dates, overlap, ownership); these inputs only
    // make the common mistakes impossible to type.
    const ok = await run(() =>
      request({
        toolId: tool._id,
        startDate,
        endDate,
        note: note || undefined,
      }),
    );
    if (ok) onDone();
  };

  return {
    today,
    startDate,
    endDate,
    note,
    busy,
    error,
    onStartChange,
    setEndDate,
    setNote,
    onSubmit,
  };
};

export default useBorrowForm;
