"use client";
import { useState } from "react";

import { Shot } from "./shot";

/** The stock page and the restyled one, with a divider to drag between them. */
export function Compare() {
  const [at, setAt] = useState(50);
  return (
    <figure>
      <div className="border-line has-focus-visible:ring-brand relative overflow-hidden rounded-lg border shadow-xs select-none has-focus-visible:ring-2">
        <Shot name="after" alt="The same page with Proxmox Restyled" />
        <div
          className="absolute inset-0"
          style={{ clipPath: `inset(0 ${100 - at}% 0 0)` }}
        >
          <Shot name="before" alt="A node's summary page in stock Proxmox" />
        </div>
        <div
          className="bg-brand pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2"
          style={{ left: `${at}%` }}
        >
          <span className="bg-fd-card ring-line absolute top-1/2 left-1/2 flex size-9 -translate-1/2 items-center justify-center rounded-lg shadow-md ring">
            <svg
              width="18"
              height="18"
              viewBox="0 0 18 18"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M5 6 2 9l3 3M13 6l3 3-3 3M2 9h14" />
            </svg>
          </span>
        </div>
        <input
          type="range"
          aria-label="How much of the stock page to show"
          min={0}
          max={100}
          value={at}
          onChange={(event) => setAt(Number(event.target.value))}
          className="absolute inset-0 size-full cursor-ew-resize touch-pan-y opacity-0"
        />
      </div>
      <figcaption className="text-fd-muted-foreground mt-2 flex justify-between text-sm">
        <span>Stock Proxmox VE 9.3</span>
        <span>Restyled</span>
      </figcaption>
    </figure>
  );
}
