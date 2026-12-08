import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface IFilterChipProps {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}

const FilterChip = (props: IFilterChipProps) => {
  const { active, onClick, children } = props;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "rounded-full border px-3 py-1 text-sm transition-colors",
        active
          ? "border-brand bg-brand text-white"
          : "border-line bg-card text-muted hover:text-ink",
      )}
    >
      {children}
    </button>
  );
};

export default FilterChip;
