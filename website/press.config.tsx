import { applyMdxPreset } from "fumadocs-mdx/config";
import { defineDocs } from "fumadocs-mdx/macro";
import { createPress, selectTreeRoot } from "fumapress";
import { metaSchema, pageSchema } from "fumapress/schema";

import { asset } from "./src/components/asset";
import { Logo } from "./src/components/logo";

interface Node {
  children?: Node[];
  depth?: number;
}
/** The changelog page includes CHANGELOG.md, whose first heading is only the package's name. */
const dropTitle = () => {
  const walk = (node: Node) => {
    if (node.children) {
      node.children = node.children.filter((child) => child.depth !== 1);
      node.children.forEach(walk);
    }
  };
  return walk;
};

const docs = defineDocs({
  dir: "content",
  docs: {
    lastModified: true,
    mdxOptions: applyMdxPreset({
      remarkPlugins: (defaults) => [dropTitle, ...defaults],
    }),
    schema: pageSchema,
  },
  meta: { schema: metaSchema },
});

export const app = createPress(docs.toFumadocsSource());

export default app.config({
  site: {
    baseUrl: "https://techwithanirudh.github.io/proxmox-restyled",
    git: { branch: "main", repo: "proxmox-restyled", user: "techwithanirudh" },
    name: "Proxmox Restyled",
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
