"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { initials } from "@/components/api";
import { CloseIcon } from "@/components/icons";

/* ---------- Avatar ---------- */
export function Avatar({
  name,
  color,
  size = 40,
  onClick,
}: {
  name: string;
  color?: string;
  size?: number;
  onClick?: () => void;
}) {
  const style = {
    width: size,
    height: size,
    backgroundColor: color ?? "#78716c",
    fontSize: Math.max(11, Math.round(size * 0.38)),
  } as const;
  const inner = (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white select-none"
      style={style}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className="shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2" aria-label={`View ${name}'s profile`}>
        {inner}
      </button>
    );
  }
  return inner;
}

/* ---------- Button ---------- */
type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export function Button({
  children,
  onClick,
  variant = "primary",
  size = "md",
  disabled,
  loading,
  type = "button",
  className = "",
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: ButtonVariant;
  size?: "sm" | "md" | "lg";
  disabled?: boolean;
  loading?: boolean;
  type?: "button" | "submit";
  className?: string;
}) {
  const sizes = {
    sm: "px-3 py-1.5 text-[13px]",
    md: "px-4 py-2 text-sm",
    lg: "px-5 py-2.5 text-[15px]",
  } as const;
  const variants: Record<ButtonVariant, string> = {
    primary: "bg-accent text-accent-text hover:opacity-85",
    secondary: "border border-border-subtle text-text-primary hover:bg-bg-hover",
    ghost: "text-text-primary hover:bg-bg-hover",
    danger: "bg-danger text-white hover:opacity-90",
  };
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-opacity disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 ${sizes[size]} ${variants[variant]} ${className}`}
    >
      {loading ? <Spinner size={16} /> : null}
      {children}
    </button>
  );
}

export function IconButton({
  label,
  onClick,
  children,
  className = "",
}: {
  label: string;
  onClick?: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-bg-hover hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 ${className}`}
    >
      {children}
    </button>
  );
}

export function Spinner({ size = 20 }: { size?: number }) {
  return (
    <span
      className="inline-block animate-spin rounded-full border-2 border-current border-t-transparent"
      style={{ width: size, height: size }}
      role="status"
      aria-label="Loading"
    />
  );
}

/* ---------- Form fields ---------- */
export function Field({
  label,
  hint,
  error,
  children,
  htmlFor,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  htmlFor: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-semibold text-text-primary">
        {label}
      </label>
      {children}
      {error ? (
        <p className="text-[13px] text-danger" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[13px] text-text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

const inputClass =
  "w-full rounded-xl border border-border-subtle bg-bg-input px-3.5 py-2.5 text-[15px] text-text-primary placeholder:text-text-muted focus:border-text-muted focus:outline-none";

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputClass} ${props.className ?? ""}`} />;
}

export function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${inputClass} resize-none ${props.className ?? ""}`} />;
}

export function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
        checked ? "bg-accent" : "bg-bg-active"
      }`}
    >
      <span
        className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${
          checked ? "left-6" : "left-1"
        }`}
      />
    </button>
  );
}

/* ---------- Tabs ---------- */
export function Tabs({
  tabs,
  active,
  onChange,
}: {
  tabs: { id: string; label: string }[];
  active: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="flex border-b border-border-subtle" role="tablist">
      {tabs.map((t) => {
        const isActive = t.id === active;
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(t.id)}
            className={`relative flex-1 px-4 py-3 text-[15px] font-semibold transition-colors focus-visible:outline-2 ${
              isActive ? "text-text-primary" : "text-text-muted hover:text-text-secondary"
            }`}
          >
            {t.label}
            {isActive ? (
              <span className="absolute right-4 bottom-0 left-4 h-[2px] rounded-full bg-text-primary" />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Modal ---------- */
export function Modal({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 pt-[8vh] weave-fade"
      onClick={onClose}
      role="presentation"
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`w-full rounded-2xl border border-border-subtle bg-bg-panel shadow-[var(--shadow-modal)] weave-pop ${
          wide ? "max-w-[640px]" : "max-w-[480px]"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <h2 className="text-[17px] font-bold text-text-primary">{title}</h2>
          <IconButton label="Close" onClick={onClose}>
            <CloseIcon size={20} />
          </IconButton>
        </div>
        <div className="px-5 pb-5">{children}</div>
      </div>
    </div>
  );
}

/* ---------- Menu ---------- */
export function Menu({
  open,
  onClose,
  children,
  align = "right",
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  align?: "left" | "right";
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      ref={ref}
      className={`absolute top-full z-40 mt-1 min-w-[200px] rounded-2xl border border-border-subtle bg-bg-panel py-1.5 shadow-[var(--shadow-menu)] weave-pop ${
        align === "right" ? "right-0" : "left-0"
      }`}
      role="menu"
    >
      {children}
    </div>
  );
}

export function MenuItem({
  children,
  onClick,
  danger,
}: {
  children: ReactNode;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={`flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm font-medium transition-colors hover:bg-bg-hover focus-visible:outline-2 ${
        danger ? "text-danger" : "text-text-primary"
      }`}
    >
      {children}
    </button>
  );
}

/* ---------- Toast ---------- */
export type ToastData = { id: number; message: string; kind: "success" | "error" };

export function Toasts({ toasts }: { toasts: ToastData[] }) {
  return (
    <div className="pointer-events-none fixed bottom-20 left-1/2 z-[60] flex -translate-x-1/2 flex-col items-center gap-2 md:bottom-6" aria-live="polite">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`rounded-full px-4 py-2.5 text-sm font-semibold shadow-[var(--shadow-menu)] weave-pop ${
            t.kind === "error" ? "bg-danger text-white" : "bg-accent text-accent-text"
          }`}
        >
          {t.message}
        </div>
      ))}
    </div>
  );
}

/* ---------- States ---------- */
export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
      <p className="text-[17px] font-bold text-text-primary">{title}</p>
      {body ? <p className="max-w-sm text-sm text-text-secondary">{body}</p> : null}
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-14 text-center" role="alert">
      <p className="text-[15px] font-semibold text-danger">{message}</p>
      {onRetry ? (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}

export function PostSkeleton() {
  return (
    <div className="flex gap-3 px-5 py-4" aria-hidden>
      <div className="weave-skeleton h-10 w-10 shrink-0 rounded-full" />
      <div className="flex flex-1 flex-col gap-2">
        <div className="weave-skeleton h-3.5 w-40 rounded" />
        <div className="weave-skeleton h-3.5 w-full rounded" />
        <div className="weave-skeleton h-3.5 w-2/3 rounded" />
        <div className="mt-1 flex gap-4">
          <div className="weave-skeleton h-4 w-10 rounded" />
          <div className="weave-skeleton h-4 w-10 rounded" />
          <div className="weave-skeleton h-4 w-10 rounded" />
        </div>
      </div>
    </div>
  );
}

export function useToast() {
  const [toasts, setToasts] = useState<ToastData[]>([]);
  const push = (message: string, kind: "success" | "error" = "success") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-2), { id, message, kind }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  };
  return { toasts, push };
}
