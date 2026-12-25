import type { ButtonHTMLAttributes, ReactNode } from "react";

interface ActionButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "ghost";
  children: ReactNode;
}

export function ActionButton({ variant = "ghost", style, children, ...rest }: ActionButtonProps) {
  const isPrimary = variant === "primary";
  return (
    <button
      type="button"
      style={{
        padding: "8px 14px",
        borderRadius: "var(--radius-sm)",
        border: isPrimary ? "1px solid transparent" : "1px solid var(--border-subtle)",
        background: isPrimary ? "var(--ink-primary)" : "transparent",
        color: isPrimary ? "var(--surface-base)" : "var(--ink-primary)",
        fontWeight: 500,
        cursor: "pointer",
        ...style,
      }}
      {...rest}
    >
      {children}
    </button>
  );
}
