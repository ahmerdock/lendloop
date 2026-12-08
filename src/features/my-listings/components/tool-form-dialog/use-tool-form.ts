import { useState, type FormEvent } from "react";
import { useMutation } from "convex/react";
import { api } from "@convex/_generated/api";
import useAsyncAction from "@/hooks/use-async-action";
import type { IToolDraft } from "../../my-listings.interface";

const useToolForm = (initial: IToolDraft, onDone: () => void) => {
  const create = useMutation(api.tools.create);
  const update = useMutation(api.tools.update);
  const [draft, setDraft] = useState(initial);
  const { busy, error, run } = useAsyncAction();

  const setField = <K extends keyof IToolDraft>(key: K, value: IToolDraft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const fields = {
      name: draft.name,
      category: draft.category,
      condition: draft.condition,
      description: draft.description,
    };
    const ok = await run(() =>
      draft._id ? update({ toolId: draft._id, ...fields }) : create(fields),
    );
    if (ok) onDone();
  };

  return { draft, setField, busy, error, onSubmit };
};

export default useToolForm;
