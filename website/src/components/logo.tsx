export function Logo() {
  return (
    <span className="flex items-center gap-2 font-semibold tracking-tight">
      <svg viewBox="0 0 24 24" className="size-5" fill="none" aria-hidden>
        <rect width="24" height="24" rx="6" className="fill-fd-foreground" />
        <path
          d="M6 8h12M6 12h7M6 16h10"
          className="stroke-fd-background"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
      Proxmox Restyled
    </span>
  );
}
