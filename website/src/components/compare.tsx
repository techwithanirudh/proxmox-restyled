"use client";
import { LayerCard } from "@cloudflare/kumo/components/layer-card";
import { ArrowsHorizontalIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { Shot } from "./shot";

/** The stock page and the restyled one, with a divider to drag between them. */
export function Compare() {
  const [at, setAt] = useState(50);
  return (
    <figure>
      <LayerCard className="has-focus-visible:ring-kumo-brand relative select-none has-focus-visible:ring-2">
        <Shot name="after" alt="The same page with Proxmox Restyled" />
        <div
          className="absolute inset-0"
          style={{ clipPath: `inset(0 ${100 - at}% 0 0)` }}
        >
          <Shot name="before" alt="A node's summary page in stock Proxmox" />
        </div>
        <div
          className="bg-kumo-brand pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2"
          style={{ left: `${at}%` }}
        >
          <span className="bg-kumo-base text-kumo-default ring-kumo-line absolute top-1/2 left-1/2 flex size-9 -translate-1/2 items-center justify-center rounded-lg shadow-md ring">
            <ArrowsHorizontalIcon size={18} />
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
      </LayerCard>
      <figcaption className="text-kumo-subtle mt-2 flex justify-between text-sm">
        <span>Stock Proxmox VE 9.3</span>
        <span>Restyled</span>
      </figcaption>
    </figure>
  );
}
