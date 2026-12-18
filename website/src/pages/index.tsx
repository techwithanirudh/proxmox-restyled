import type { WakuRouteConfig } from "fumapress";
import { Link } from "fumapress/client";

import { asset } from "../components/asset";
import { Compare } from "../components/compare";

const button =
  "inline-flex h-10 items-center rounded-lg px-4 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fd-ring";

const facts = [
  [
    "Every page, light and dark",
    "Pages, tables, dialogs, menus, the login screen and the built-in manual. It follows the theme you picked in Proxmox.",
  ],
  [
    "Still Proxmox",
    "It sends the same requests and checks the same permissions. Only the look and the layout change.",
  ],
  [
    "Nothing on your server",
    "It runs in your browser through a userscript manager. Switch it off and reload to get the stock interface back.",
  ],
  [
    "Built to survive updates",
    "Each part loads on its own. If one doesn't fit a newer Proxmox, you see the stock control in its place.",
  ],
] as const;

export function getConfig() {
  return {
    data: {
      description: "A clean, flat interface for Proxmox VE, in light and dark.",
      title: "Proxmox Restyled",
    },
  } satisfies WakuRouteConfig;
}

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 pt-16 pb-24 sm:px-6 sm:pt-20">
      <h1 className="text-4xl leading-tight font-semibold tracking-tight text-balance sm:text-5xl">
        A cleaner look for Proxmox VE
      </h1>
      <p className="text-fd-muted-foreground mt-4 max-w-xl text-lg leading-relaxed text-pretty">
        A userscript that restyles the whole web interface. It installs in your
        browser in a minute and leaves your server alone.
      </p>
      <div className="mt-8 mb-14 flex flex-wrap gap-3">
        <a
          href={asset("proxmox-restyled.user.js")}
          className={`${button} bg-[oklch(0.5772_0.2324_260)] text-white hover:bg-[oklch(0.52_0.22_260)]`}
        >
          Install script
        </a>
        <Link href="/docs" className={`${button} hover:bg-fd-accent border`}>
          Read the docs
        </Link>
      </div>
      <Compare />
      <dl className="mt-20 grid gap-x-12 gap-y-10 sm:grid-cols-2">
        {facts.map(([title, text]) => (
          <div key={title}>
            <dt className="font-semibold">{title}</dt>
            <dd className="text-fd-muted-foreground mt-2 leading-relaxed text-pretty">
              {text}
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-fd-muted-foreground mt-20 border-t pt-6 text-sm">
        A personal project, not affiliated with Proxmox Server Solutions GmbH.
      </p>
    </main>
  );
}
