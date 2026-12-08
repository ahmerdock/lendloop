import { useCallback, useSyncExternalStore } from "react";
import { THEME_STORAGE_KEY } from "@/constants";

export type Theme = "light" | "dark";

// The <html> class is the single source of truth. The inline script in the root layout
// sets it before first paint (no flash); this hook reads it and keeps it in sync.
const subscribe = (onChange: () => void) => {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  return () => observer.disconnect();
};

const getTheme = (): Theme =>
  document.documentElement.classList.contains("dark") ? "dark" : "light";

const useTheme = () => {
  const theme = useSyncExternalStore(
    subscribe,
    getTheme,
    () => "light" as Theme,
  );

  const toggleTheme = useCallback(() => {
    const next: Theme = getTheme() === "dark" ? "light" : "dark";
    document.documentElement.classList.toggle("dark", next === "dark");
    localStorage.setItem(THEME_STORAGE_KEY, next);
  }, []);

  return { theme, toggleTheme };
};

export default useTheme;
