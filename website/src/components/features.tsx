import { LayerCard } from "@cloudflare/kumo/components/layer-card";

import { Shot } from "./shot";

const FEATURES = [
  {
    alt: "A node's tabs with the System menu open",
    name: "Tabs replace the second sidebar",
    shot: "tabs",
    text: "Related pages share one tab. A node's network, DNS and system log are all under System.",
  },
  {
    alt: "Quick search listing guests, storages and networks",
    name: "Quick search shows status",
    shot: "search",
    text: "Each result has its type, ID and tags, and a dot that tells you whether it is running.",
  },
  {
    alt: "Memory usage chart of a node",
    name: "Charts print their latest value",
    shot: "charts",
    text: "You can read the current number without pointing at the line. Click a name to hide its line.",
  },
  {
    alt: "The contact details group in the Add user dialog",
    name: "Dialogs are split into groups",
    shot: "dialogs",
    text: "Sign-in, contact details and advanced options each have a heading and a line above them.",
  },
  {
    alt: "System log with its filter and time span",
    name: "Logs keep their controls in one row",
    shot: "logs",
    text: "Filter as you type, follow the log live, or choose a time span. The log stays where it is.",
  },
  {
    alt: "Start page of the Proxmox VE manual",
    name: "The manual is restyled too",
    shot: "manual",
    text: "Help buttons open the same manual, with a chapter list, copy buttons and a dark theme.",
  },
];

export function Features() {
  return (
    <section className="mt-24">
      <h2 className="text-2xl/tight font-semibold tracking-[-0.015em]">
        What changes
      </h2>
      <p className="text-kumo-subtle mt-2 max-w-[64ch] text-pretty">
        Every page, dialog and menu is restyled. These pictures are from a test
        server running Proxmox VE 9.3.
      </p>
      <LayerCard className="bg-kumo-hairline mt-6 grid gap-px sm:grid-cols-2">
        {FEATURES.map(({ alt, name, shot, text }) => (
          <div key={shot} className="bg-kumo-base flex flex-col">
            <div className="p-6">
              <h3 className="font-semibold">{name}</h3>
              <p className="text-kumo-subtle mt-1 text-pretty">{text}</p>
            </div>
            <div className="border-kumo-hairline mt-auto ml-6 overflow-hidden rounded-tl-lg border-t border-l">
              <Shot name={shot} alt={alt} width={1200} height={720} />
            </div>
          </div>
        ))}
      </LayerCard>
    </section>
  );
}
