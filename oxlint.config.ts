import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";

export default defineConfig({
  env: core.env,
  extends: [core],
  globals: {
    Ext: "readonly",
    PVE: "readonly",
    Proxmox: "readonly",
    gettext: "readonly",
  },
  ignorePatterns: [...(core.ignorePatterns ?? []), "tests"],
  rules: {
    // `x == null` also covers undefined, which is what Proxmox's data needs.
    eqeqeq: ["error", "always", { null: "ignore" }],
    "no-eq-null": "off",

    // Ext finds the parent method through `arguments` and a plain function's caller.
    "func-names": "off",
    "func-style": "off",
    "prefer-rest-params": "off",
    "unicorn/prefer-reflect-apply": "off",
    "unicorn/prefer-spread": "off",

    // Function declarations are hoisted, and files read top down this way.
    "no-use-before-define": ["error", { functions: false, variables: false }],

    // The fixes these suggest are wrong here: Number("11px"), esbuild's "utf8", and
    // `value.startsWith()` on fields that Proxmox leaves empty, and dropping the copy
    // that keeps a live DOM list from shrinking while we loop over it.
    "unicorn/no-useless-spread": "off",
    "unicorn/prefer-number-coercion": "off",
    "unicorn/prefer-string-starts-ends-with": "off",
    "unicorn/text-encoding-identifier-case": "off",

    // Taste, not bugs.
    complexity: "off",
    "no-await-in-loop": "off",
    "no-empty-function": ["error", { allow: ["arrowFunctions"] }],
    "no-inline-comments": "off",
    "no-loop-func": "off",
    "no-multi-assign": "off",
    "no-nested-ternary": "off",
    "no-plusplus": "off",
    "no-void": "off",
    "one-var": "off",
    "prefer-destructuring": "off",
    "prefer-named-capture-group": "off",
    "promise/avoid-new": "off",
    "require-unicode-regexp": "off",
    "sort-vars": "off",
    "unicorn/consistent-function-scoping": "off",
    "unicorn/import-style": "off",
    "unicorn/no-array-for-each": "off",
    "unicorn/no-array-reduce": "off",
    "unicorn/no-array-sort": "off",
    "unicorn/no-this-assignment": "off",
    "unicorn/no-unreadable-array-destructuring": "off",
    "unicorn/prefer-add-event-listener": "off",
  },
});
