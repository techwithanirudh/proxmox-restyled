export function Logo() {
  return (
    <span className="flex items-center gap-2 text-base font-semibold tracking-tight">
      <svg aria-hidden="true" className="size-5" viewBox="0 0 32 32">
        <path
          d="M6 2h20a4 4 0 0 1 4 4v4.5a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V6a4 4 0 0 1 4-4ZM6 17.5h20a4 4 0 0 1 4 4V26a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4v-4.5a4 4 0 0 1 4-4Z"
          fill="currentColor"
        />
        <path
          d="M19.375 2H26a4 4 0 0 1 4 4v4.5a4 4 0 0 1-4 4H15.469ZM14.531 17.5H26a4 4 0 0 1 4 4V26a4 4 0 0 1-4 4H10.625Z"
          fill="#056dff"
        />
        <path
          d="M24 6.25a2 2 0 1 1 0 4 2 2 0 0 1 0-4ZM24 21.75a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z"
          fill="#fff"
        />
      </svg>
      Proxmox Restyled
    </span>
  );
}
