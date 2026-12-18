"use client";
import { useState } from "react";

import { asset } from "./asset";

const shot = (name: string, alt: string, className: string) =>
  ["light", "dark"].map((theme) => (
    <img
      key={theme}
      src={asset(`shots/${name}-${theme}.jpg`)}
      alt={alt}
      width={1440}
      height={900}
      draggable={false}
      className={`${theme === "light" ? "dark:hidden" : "hidden dark:block"} w-full ${className}`}
    />
  ));

/** The stock page and the restyled one, with a divider to drag between them. */
export function Compare() {
  const [at, setAt] = useState(50);
  return (
    <figure>
      <div className="has-focus-visible:ring-fd-ring relative overflow-hidden rounded-lg border select-none has-focus-visible:ring-2">
        {shot("after", "The same page with Proxmox Restyled", "")}
        <div
          className="absolute inset-0"
          style={{ clipPath: `inset(0 ${100 - at}% 0 0)` }}
        >
          {shot("before", "A node's summary page in stock Proxmox", "")}
        </div>
        <div
          className="bg-fd-primary pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2"
          style={{ left: `${at}%` }}
        >
          <span className="bg-fd-primary text-fd-primary-foreground absolute top-1/2 left-1/2 flex size-9 -translate-1/2 items-center justify-center rounded-full shadow-md">
            <svg viewBox="0 0 16 16" className="size-4" fill="none" aria-hidden>
              <path
                d="M5.5 4.5 2 8l3.5 3.5M10.5 4.5 14 8l-3.5 3.5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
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
      <figcaption className="text-fd-muted-foreground mt-3 flex justify-between text-sm">
        <span>Stock Proxmox VE 9.3</span>
        <span>Restyled</span>
      </figcaption>
    </figure>
  );
}
