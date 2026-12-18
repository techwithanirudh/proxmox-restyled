import { execFileSync } from "node:child_process";

interface Node {
  type: string;
  children?: Node[];
  depth?: number;
  value?: string;
  name?: string;
  attributes?: { type: "mdxJsxAttribute"; name: string; value: string }[];
}

const element = (name: string, className: string, children: Node[]): Node => ({
  attributes: [
    { name: "className", type: "mdxJsxAttribute", value: className },
  ],
  children,
  name,
  type: "mdxJsxFlowElement",
});

const textOf = (node: Node): string =>
  node.value ?? (node.children ?? []).map(textOf).join("");

/** The day a version's heading came into CHANGELOG.md. */
const dateOf = (version: string) => {
  const days = execFileSync(
    "git",
    ["log", "--format=%cs", `-S## ${version}\n`, "--", ":/CHANGELOG.md"],
    { encoding: "utf-8" }
  );
  const day = days.trim().split("\n").at(-1);
  return day
    ? new Date(day).toLocaleDateString("en", {
        day: "numeric",
        month: "long",
        timeZone: "UTC",
        year: "numeric",
      })
    : "";
};

const update = ([heading, ...notes]: [Node, ...Node[]]) =>
  element("section", "update", [
    element("div", "update-label", [
      heading,
      {
        children: [{ type: "text", value: dateOf(textOf(heading)) }],
        type: "paragraph",
      },
    ]),
    element(
      "div",
      "update-notes",
      notes.map((note) =>
        note.depth === 3
          ? {
              children: [{ children: note.children, type: "strong" }],
              type: "paragraph",
            }
          : note
      )
    ),
  ]);

/** Turns the included CHANGELOG.md into one section per version. */
export const remarkChangelog = () => {
  const walk = (node: Node) => {
    const { children = [] } = node;
    const title = children.findIndex(
      (child) => child.depth === 1 && textOf(child) === "proxmox-restyled"
    );
    if (title === -1) {
      children.forEach(walk);
      return;
    }
    const versions: [Node, ...Node[]][] = [];
    for (const child of children.slice(title + 1)) {
      if (child.depth === 2) {
        versions.push([child]);
      } else {
        versions.at(-1)?.push(child);
      }
    }
    node.children = [...children.slice(0, title), ...versions.map(update)];
  };
  return walk;
};
