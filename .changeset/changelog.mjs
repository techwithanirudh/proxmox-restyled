export default {
  getDependencyReleaseLine: () => "",
  getReleaseLine: ({ summary }) =>
    summary
      .trim()
      .split("\n")
      .filter(Boolean)
      .map((line) => (line.startsWith("- ") ? line : `- ${line}`))
      .join("\n"),
};
