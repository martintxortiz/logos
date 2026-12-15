import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { CircularDots } from "loading-dev";
import { cn } from "@/lib/utils";

type ButtonSize = "default" | "icon";
type ButtonVariant = "ghost" | "muted" | "primary" | "destructive";

export const mutedButtonClass =
  "bg-muted font-normal text-foreground hover:bg-muted-active aria-expanded:bg-muted-active";

export const primaryButtonClass =
  "bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground active:bg-primary/80 active:text-primary-foreground dark:bg-white dark:text-black dark:hover:bg-white/90 dark:hover:text-black dark:active:bg-white/80 dark:active:text-black";

export const destructiveButtonClass =
  "bg-red-600 text-white hover:bg-red-700 hover:text-white active:bg-red-800 active:text-white";

const variantClasses: Record<ButtonVariant, string | undefined> = {
  ghost: undefined,
  muted: mutedButtonClass,
  primary: primaryButtonClass,
  destructive: destructiveButtonClass,
};

export function buttonClassName(
  size: ButtonSize = "default",
  className?: string,
  variant: ButtonVariant = "ghost",
) {
  return cn(
    "inline-flex shrink-0 cursor-pointer items-center justify-center rounded-xs border border-transparent bg-transparent bg-clip-padding text-sm font-medium whitespace-nowrap text-muted-foreground/70 transition-colors select-none hover:bg-muted hover:text-foreground active:bg-muted-active active:text-foreground disabled:pointer-events-none disabled:opacity-50 aria-expanded:bg-muted aria-expanded:text-foreground aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 aria-[current=page]:bg-muted-active aria-[current=page]:text-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
    size === "icon" ? "size-8" : "h-8 gap-1.5 px-2.5 pb-px [&>svg]:mt-px",
    variantClasses[variant],
    className,
  );
}

export function Button({
  className,
  size,
  variant,
  loading = false,
  disabled,
  children,
  ...props
}: Omit<ButtonPrimitive.Props, "className"> & {
  className?: string;
  size?: ButtonSize;
  variant?: ButtonVariant;
  loading?: boolean;
}) {
  return (
    <ButtonPrimitive
      data-slot="button"
      data-loading={loading || undefined}
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      className={buttonClassName(size, cn(loading && "relative", className), variant)}
      {...props}
    >
      {loading ? (
        <>
          <span className="invisible inline-flex items-center gap-1.5">{children}</span>
          <span className="absolute inset-0 grid place-items-center" aria-hidden>
            <CircularDots size={14} className="size-3.5" />
          </span>
        </>
      ) : (
        children
      )}
    </ButtonPrimitive>
  );
}
