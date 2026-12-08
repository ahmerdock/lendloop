import { cn } from "@/lib/utils";
import type {
  ICustomButtonProps,
  TButtonVariant,
} from "./custom-button.interface";

const VARIANTS: Record<TButtonVariant, string> = {
  primary: "bg-brand text-white hover:bg-brand-dark",
  secondary: "bg-card text-ink border border-line hover:bg-paper",
  danger: "bg-card text-clay border border-clay/40 hover:bg-clay-soft",
  ghost: "text-muted hover:text-ink hover:bg-card",
};

/** Button styling, also used on <Link> elements that should look like buttons. */
export const buttonClass = (
  variant: TButtonVariant = "primary",
  className?: string,
) =>
  cn(
    "inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
    VARIANTS[variant],
    className,
  );

const CustomButton = (props: ICustomButtonProps) => {
  const { variant = "primary", className, type = "button", ...rest } = props;
  return (
    <button type={type} className={buttonClass(variant, className)} {...rest} />
  );
};

export default CustomButton;
