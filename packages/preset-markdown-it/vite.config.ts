import { defineConfig } from "vite-plus";

export default defineConfig({
  run: {
    tasks: {
      build: { command: "vp pack", cache: true },
      dev: { command: "vp pack --watch", cache: false }
    }
  },
  pack: {
    entry: ["src/index.ts"],
    copy: [{ from: "src/styles.css" }],
    deps: {
      // tsdown <0.23 compatibility: resolve external dependency subpaths.
      // Remove to preserve subpath imports as written (the new default).
      // https://tsdown.dev/options/dependencies#deps-resolvedepsubpath
      resolveDepSubpath: true,
      neverBundle: ["markdown-it"],
      // Inline the markdown-it types derived in core, so the declarations import nothing but markdown-it, whichever major the user has.
      dts: { alwaysBundle: ["@mirrordown/core/markdown-it"] },
      onlyBundle: false
    },
    dts: true
  }
});
