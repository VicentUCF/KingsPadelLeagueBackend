/** @type {import('@commitlint/types').UserConfig} */
export default {
  extends: ["@commitlint/config-conventional"],
  rules: {
    // Enforce short subject line
    "header-max-length": [2, "always", 100],
    // Allowed types
    "type-enum": [
      2,
      "always",
      [
        "feat",     // new feature
        "fix",      // bug fix
        "chore",    // maintenance (deps, build, etc.)
        "docs",     // documentation only
        "style",    // formatting, no logic change
        "refactor", // code restructure, no feature/fix
        "test",     // add or fix tests
        "perf",     // performance improvement
        "ci",       // CI/CD changes
        "revert",   // revert a previous commit
      ],
    ],
  },
};
