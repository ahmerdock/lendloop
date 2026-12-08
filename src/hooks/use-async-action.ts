import { useCallback, useState } from "react";
import { errorMessage } from "@/lib/format";

/**
 * Runs a mutation with a busy flag and a user-safe error message, so every button
 * and form handles failures the same way.
 */
const useAsyncAction = () => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      return true;
    } catch (err) {
      setError(errorMessage(err));
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  return { busy, error, setError, run };
};

export default useAsyncAction;
