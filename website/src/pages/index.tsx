import { LinkButton } from "@cloudflare/kumo/components/button";
import { LayerCard } from "@cloudflare/kumo/components/layer-card";
import { Link } from "@cloudflare/kumo/components/link";
import type { WakuRouteConfig } from "fumapress";
import type { ReactNode } from "react";

import { asset } from "../components/asset";
import { Compare } from "../components/compare";
import { Shot } from "../components/shot";

export function getConfig() {
  return {
    data: {
      description:
        "A userscript that restyles the Proxmox VE web interface, in light and dark.",
      title: "Proxmox Restyled",
    },
  } satisfies WakuRouteConfig;
}

const Section = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) => (
  <section className="text-kumo-subtle mt-12 max-w-[64ch] text-pretty">
    <h2 className="text-kumo-default mb-3 text-lg/snug font-semibold">
      {title}
    </h2>
    {children}
  </section>
);

export default function Home() {
  return (
    <div className="mx-auto w-full max-w-(--fd-layout-width) px-4 pt-18 pb-24 text-base/relaxed">
      <h1 className="text-[1.75rem]/tight font-semibold tracking-[-0.015em]">
        Proxmox Restyled
      </h1>
      <p className="text-kumo-subtle mt-2 max-w-[64ch] text-lg/relaxed text-pretty">
        A userscript that restyles the Proxmox VE web interface. This is an
        unofficial, personal project, so read the code before you install it on
        a server you care about.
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
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <LayerCard>
          <Shot name="hardware" alt="Hardware table of a virtual machine" />
        </LayerCard>
        <LayerCard>
          <Shot name="dialog" alt="Dialog that creates a virtual machine" />
        </LayerCard>
      </div>
      <Section title="Install">
        <ol className="list-decimal space-y-1 pl-5">
          <li>
            Add{" "}
            <Link variant="current" href="https://www.tampermonkey.net">
              Tampermonkey
            </Link>{" "}
            or{" "}
            <Link variant="current" href="https://violentmonkey.github.io">
              Violentmonkey
            </Link>{" "}
            to your browser.
          </li>
          <li>Choose Install script above and confirm.</li>
          <li>Reload Proxmox.</li>
        </ol>
      </Section>
      <Section title="What stays the same">
        <p>
          Forms send what the stock interface sends, and the server still checks
          your permissions. If a part fails on a newer Proxmox, you see the
          stock control in its place.
        </p>
      </Section>
      <Section title="Remove">
        <p>
          Switch the script off and reload. It installs nothing on the server.
        </p>
      </Section>
      <Section title="Not official">
        <p>Not affiliated with Proxmox Server Solutions GmbH.</p>
      </Section>
    </div>
  );
}
