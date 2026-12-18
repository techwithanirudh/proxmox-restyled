import { LinkButton } from "@cloudflare/kumo/components/button";
import { Link } from "@cloudflare/kumo/components/link";
import type { WakuRouteConfig } from "fumapress";

import { asset } from "../components/asset";
import { Compare } from "../components/compare";
import { Features } from "../components/features";

export function getConfig() {
  return {
    data: {
      description:
        "A userscript that restyles the Proxmox VE web interface, in light and dark.",
      title: "Proxmox Restyled",
    },
  } satisfies WakuRouteConfig;
}

const STEPS = [
  {
    name: "Add a script manager",
    text: (
      <>
        Install{" "}
        <Link variant="current" href="https://www.tampermonkey.net">
          Tampermonkey
        </Link>{" "}
        or{" "}
        <Link variant="current" href="https://violentmonkey.github.io">
          Violentmonkey
        </Link>{" "}
        in your browser.
      </>
    ),
  },
  {
    name: "Install the script",
    text: "Choose Install script and confirm. New versions install themselves.",
  },
  {
    name: "Reload Proxmox",
    text: "To go back, switch the script off and reload again.",
  },
];

const PROMISES = [
  {
    name: "Nothing on the server",
    text: "The script runs in your browser. It makes no requests of its own.",
  },
  {
    name: "Same requests",
    text: "Forms send what the stock interface sends, and the server still checks your permissions.",
  },
  {
    name: "Stock as a fallback",
    text: "If a part fails on a newer Proxmox, you see the stock control in its place.",
  },
];

export default function Home() {
  return (
    <div className="mx-auto w-full max-w-(--fd-layout-width) px-4 pt-18 text-base/relaxed">
      <h1 className="text-[2rem]/tight font-semibold tracking-[-0.02em]">
        Proxmox Restyled
      </h1>
      <p className="text-kumo-subtle mt-2 max-w-[60ch] text-lg/relaxed text-pretty">
        A userscript that restyles the Proxmox VE web interface, in light and
        dark.
      </p>
      <div className="mt-6 mb-10 flex flex-wrap gap-2">
        <LinkButton
          variant="primary"
          size="lg"
          href={asset("proxmox-restyled.user.js")}
        >
          Install script
        </LinkButton>
        <LinkButton variant="secondary" size="lg" href={asset("docs")}>
          Read the docs
        </LinkButton>
      </div>
      <Compare />
      <Features />
      <section className="mt-24 grid gap-x-8 gap-y-6 sm:grid-cols-3">
        <h2 className="text-2xl/tight font-semibold tracking-[-0.015em] sm:col-span-3">
          What stays the same
        </h2>
        {PROMISES.map(({ name, text }) => (
          <div key={name} className="border-kumo-hairline border-t pt-4">
            <h3 className="font-semibold">{name}</h3>
            <p className="text-kumo-subtle mt-1 text-pretty">{text}</p>
          </div>
        ))}
      </section>
      <section className="mt-24">
        <h2 className="text-2xl/tight font-semibold tracking-[-0.015em]">
          Install
        </h2>
        <ol className="mt-6 grid gap-x-8 gap-y-6 sm:grid-cols-3">
          {STEPS.map(({ name, text }, index) => (
            <li key={name} className="border-kumo-hairline border-t pt-4">
              <h3 className="font-semibold">
                <span className="text-kumo-subtle mr-2 tabular-nums">
                  {index + 1}
                </span>
                {name}
              </h3>
              <p className="text-kumo-subtle mt-1 text-pretty">{text}</p>
            </li>
          ))}
        </ol>
      </section>
      <footer className="border-kumo-hairline text-kumo-subtle mt-24 border-t py-8 text-sm text-pretty">
        An unofficial, personal project, not affiliated with Proxmox Server
        Solutions GmbH. Read the code before you install it on a server you care
        about.
      </footer>
    </div>
  );
}
