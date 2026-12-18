import { buttonVariants } from "fumadocs-ui/components/ui/button";
import type { ComponentProps } from "react";

/** A link that looks like Fumadocs' buttons, at the size of the landing page. */
export function LinkButton({
  variant,
  ...props
}: ComponentProps<"a"> & { variant: "primary" | "secondary" }) {
  return (
    <a
      {...props}
      className={`${buttonVariants({ variant })} h-10 rounded-lg! px-4`}
    />
  );
}
