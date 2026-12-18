import { HomeLayout } from "fumadocs-ui/layouts/home";
import { getPressContext } from "fumapress";
import type { WakuRouteProps } from "fumapress";
import type { ReactNode } from "react";

import type { app } from "../../press.config";

export default async function Layout({
  lang,
  children,
}: WakuRouteProps<typeof app> & { children: ReactNode }) {
  const { nav, links, githubUrl, themeSwitch, searchToggle } =
    await getPressContext<typeof app>().getLayoutProps({ lang });
  return (
    <HomeLayout
      className="[--fd-layout-width:960px]"
      {...{ githubUrl, links, nav, searchToggle, themeSwitch }}
    >
      {children}
    </HomeLayout>
  );
}
