import { applyMdxPreset } from "fumadocs-mdx/config";
import { defineDocs } from "fumadocs-mdx/macro";
import { createPress, selectTreeRoot } from "fumapress";
import { metaSchema, pageSchema } from "fumapress/schema";

import { remarkChangelog } from "./src/changelog";
import { asset } from "./src/components/asset";
import { Logo } from "./src/components/logo";

const docs = defineDocs({
  dir: "content",
  docs: {
    mdxOptions: applyMdxPreset({
      remarkPlugins: (defaults) => [remarkChangelog, ...defaults],
    }),
    schema: pageSchema,
  },
  meta: { schema: metaSchema },
});

const NAME = "Proxmox Restyled";

export const app = createPress(docs.toFumadocsSource());

export default app.config({
  async head({ page }) {
    if (!page) {
      return;
    }
    const { title } = await this.getPageData(page);
    return [{ children: `${title} | ${NAME}`, tag: "title" }];
  },
  site: {
    baseUrl: "https://proxmox-restyled.vercel.app",
    git: { branch: "main", repo: "proxmox-restyled", user: "techwithanirudh" },
    name: NAME,
  },
  ui: {
    layoutProps: {
      links: [
        { active: "url", text: "Docs", url: "/docs" },
        { active: "url", text: "Changelog", url: "/docs/changelog" },
      ],
      nav: { title: <Logo /> },
    },
    renderRoot: ({ head, children }) => (
      <html lang="en" suppressHydrationWarning>
        <head>
          {head}
          <link rel="icon" type="image/svg+xml" href={asset("icon.svg")} />
        </head>
        <body className="flex min-h-screen flex-col">{children}</body>
      </html>
    ),
    renderPage(props) {
      return props.renderDefault({
        layout: "notebook",
        layoutProps: { tree: selectTreeRoot(props.layoutProps.tree, "docs") },
      });
    },
  },
});
