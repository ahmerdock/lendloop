import { cn } from "@/lib/utils";
import type { ICardProps } from "./card.interface";

const Card = (props: ICardProps) => {
  const { children, className } = props;
  return (
    <div
      className={cn(
        "rounded-xl border border-line bg-card p-4 shadow-sm",
        className,
      )}
    >
      {children}
    </div>
  );
};

export default Card;
