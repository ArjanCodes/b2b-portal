import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import tailwindcss from "eslint-plugin-tailwindcss";

// The React Compiler static-analysis rules (shipped at error severity by
// eslint-plugin-react-hooks 7 via eslint-config-next) are advisory for us: we
// don't enable the React Compiler, so these flag would-be-optimizer issues
// rather than real bugs. Downgrade them to warnings. `rules-of-hooks` and
// `exhaustive-deps` are deliberately left untouched — they catch genuine bugs
// regardless of the compiler.
const reactCompilerRulesAsWarnings = Object.fromEntries(
  [
    "set-state-in-effect",
    "set-state-in-render",
    "no-deriving-state-in-effects",
    "purity",
    "refs",
    "immutability",
    "globals",
    "incompatible-library",
    "preserve-manual-memoization",
    "memoized-effect-dependencies",
    "exhaustive-effect-dependencies",
    "static-components",
    "component-hook-factories",
    "error-boundaries",
    "capitalized-calls",
    "use-memo",
    "void-use-memo",
    "gating",
    "unsupported-syntax",
  ].map((rule) => [`react-hooks/${rule}`, "warn"]),
);

/** @type {import('eslint').Linter.Config[]} */
export default [
  { ignores: [".next/**", "out/**", "build/**", "next-env.d.ts"] },
  ...nextCoreWebVitals,
  ...tailwindcss.configs["flat/recommended"],
  { rules: reactCompilerRulesAsWarnings },
];
