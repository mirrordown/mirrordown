import { defineConfig } from "vite-plus";

export default defineConfig({
  run: {
    tasks: {
      build: { command: "vp pack", cache: true },
      dev: { command: "vp pack --watch", cache: false }
    }
  },
  pack: {
    // The tab icons, file-tree icons and prompt service icons are their own entries, so only the plugins that use them load them.
    entry: {
      index: "src/index.ts",
      "tab-icons": "src/tab-icons/index.ts",
      "file-tree": "src/file-tree/index.ts",
      prompt: "src/prompt/index.ts",
      // Types only, which each markdown-it plugin inlines into its own declarations (see the module).
      "markdown-it": "src/markdown-it.ts"
    },
    // The markdown-it types stay an import, so a plugin inlining the module above names the markdown-it its user has.
    deps: { neverBundle: ["markdown-it"] },
    dts: true
  }
});
