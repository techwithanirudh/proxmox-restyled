import { asset } from "./asset";

/** A screenshot in the reader's theme, from public/shots. */
export function Shot({ name, alt }: { name: string; alt: string }) {
  return ["light", "dark"].map((theme) => (
    <img
      key={theme}
      src={asset(`shots/${name}-${theme}.jpg`)}
      alt={alt}
      width={1440}
      height={900}
      draggable={false}
      className={`${theme === "light" ? "dark:hidden" : "hidden dark:block"} w-full`}
    />
  ));
}
