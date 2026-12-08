import type { ButtonHTMLAttributes } from "react";

export type TButtonVariant = "primary" | "secondary" | "danger" | "ghost";

export interface ICustomButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: TButtonVariant;
}
