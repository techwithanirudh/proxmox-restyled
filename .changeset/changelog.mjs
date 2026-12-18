// The changelog is read by people who use the script, so it has no commit hashes. "bun run version" names its sections.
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
