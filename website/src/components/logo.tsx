/** The stock page on the left, the restyled one on the right. public/icon.svg is the same drawing. */
export function Logo() {
  return (
    <span className="flex items-center gap-2 text-base font-semibold tracking-tight">
      <svg viewBox="0 0 20 20" className="size-5" aria-hidden>
        <path
          d="M6 1.75h3.25v16.5H6A4.25 4.25 0 0 1 1.75 14V6A4.25 4.25 0 0 1 6 1.75Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <path
          d="M10.75 1H14a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5h-3.25Z"
          className="fill-kumo-brand"
        />
      </svg>
      Proxmox Restyled
    </span>
  );
}
