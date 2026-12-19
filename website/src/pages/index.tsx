import type { WakuRouteConfig } from "fumapress";

import { asset } from "../components/asset";
import { LinkButton } from "../components/button";
import { Compare } from "../components/compare";
import { Features } from "../components/features";

export function getConfig() {
  return {
    data: {
      description: "A userscript that restyles the Proxmox VE web interface.",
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
        <a
          className="underline underline-offset-4"
          href="https://www.tampermonkey.net"
        >
          Tampermonkey
        </a>{" "}
        or{" "}
        <a
          className="underline underline-offset-4"
          href="https://violentmonkey.github.io"
        >
          Violentmonkey
        </a>{" "}
        in your browser.
      </>
    ),
  },
  {
    name: "Install the script",
    text: "Choose Install script and confirm. It never updates without asking you.",
  },
  {
    name: "Reload Proxmox",
    text: "To go back, switch the script off and reload again.",
  },
];

export default function Home() {
  return (
    <div className="mx-auto w-full max-w-(--fd-layout-width) px-4 pt-18 text-base/relaxed">
      <h1 className="text-[2rem]/tight font-semibold tracking-[-0.02em]">
        Proxmox Restyled
      </h1>
      <p className="text-fd-muted-foreground mt-2 max-w-[60ch] text-lg/relaxed text-pretty">
        A userscript that restyles the Proxmox VE web interface.
      </p>
      <div className="mt-6 mb-10 flex flex-wrap gap-2">
        <LinkButton variant="primary" href={asset("proxmox-restyled.user.js")}>
          Install script
        </LinkButton>
        <LinkButton variant="secondary" href={asset("docs")}>
          Read the docs
        </LinkButton>
      </div>
      <Compare />
      <Features />
      <section className="mt-24">
        <h2 className="text-2xl/tight font-semibold tracking-[-0.015em]">
          Install
        </h2>
        <ol className="mt-6 grid gap-x-8 gap-y-6 sm:grid-cols-3">
          {STEPS.map(({ name, text }, index) => (
            <li key={name} className="border-t pt-4">
              <h3 className="font-semibold">
                <span className="text-fd-muted-foreground mr-2 tabular-nums">
                  {index + 1}
                </span>
                {name}
              </h3>
              <p className="text-fd-muted-foreground mt-1 text-pretty">
                {text}
              </p>
            </li>
          ))}
        </ol>
      </section>
      <footer className="text-fd-muted-foreground mt-24 border-t py-8 text-sm text-pretty">
        An unofficial, personal project, not affiliated with Proxmox Server
        Solutions GmbH. Read the code before you install it on a server you care
        about.
      </footer>
    </div>
  );
}
