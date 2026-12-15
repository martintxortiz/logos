import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cn } from "@/lib/utils";

type ButtonSize = "default" | "icon";
type ButtonVariant = "ghost" | "muted";

export const mutedButtonClass =
  "bg-muted font-normal text-foreground hover:bg-muted-active aria-expanded:bg-muted-active";

export function buttonClassName(
  size: ButtonSize = "default",
  className?: string,
  variant: ButtonVariant = "ghost",
) {
  return cn(
    "inline-flex shrink-0 cursor-pointer items-center justify-center rounded-xs border border-transparent bg-transparent bg-clip-padding text-sm font-medium whitespace-nowrap text-muted-foreground/70 transition-colors select-none hover:bg-muted hover:text-foreground active:bg-muted-active active:text-foreground disabled:pointer-events-none disabled:opacity-50 aria-expanded:bg-muted aria-expanded:text-foreground aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 aria-[current=page]:bg-muted-active aria-[current=page]:text-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
    size === "icon" ? "size-8" : "h-8 gap-1.5 px-2.5 pb-px [&>svg]:mt-px",
    variant === "muted" && mutedButtonClass,
    className,
  );
}

export function Button({
  className,
  size,
  variant,
  ...props
}: Omit<ButtonPrimitive.Props, "className"> & {
  className?: string;
  size?: ButtonSize;
  variant?: ButtonVariant;
}) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={buttonClassName(size, className, variant)}
      {...props}
    />
  );
}
