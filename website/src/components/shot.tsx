import { asset } from "./asset";

/** A screenshot in the reader's theme, from public/shots. */
export function Shot({
  name,
  alt,
  width = 1440,
  height = 900,
}: {
  name: string;
  alt: string;
  width?: number;
  height?: number;
}) {
  return ["light", "dark"].map((theme) => (
    <img
      key={theme}
      src={asset(`shots/${name}-${theme}.jpg`)}
      alt={alt}
      width={width}
      height={height}
      loading="lazy"
      draggable={false}
      className={`${theme === "light" ? "dark:hidden" : "hidden dark:block"} w-full`}
    />
  ));
}
