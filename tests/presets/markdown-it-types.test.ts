import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import ts from "typescript";

// The packages' published declarations hold with markdown-it 15's own types and with 14's `@types/markdown-it`, which a project on 14 has. The two export different names: 15 has `Token` and the states at its root and no plugin types, 14's types have `PluginSimple` and the like and keep `Token` under `lib/`. So a consumer of the preset and every plugin is type-checked against each, through the BUILT declarations (run the build first, as CI does), with the library check on, and any error in our declarations or the consumer fails.
const root = join(import.meta.dirname, `../..`).replaceAll(`\\`, `/`);
const consumer = `${root}/tests/presets/markdown-it-types/consumer.ts`;
const typesFor14 = `${root}/node_modules/@types/markdown-it/index.d.mts`;
const typesFor15 = `${root}/node_modules/markdown-it/dist/markdown-it.d.mts`;

const majors = {
  // No `development` condition, so each package resolves to its `dist` declarations.
  15: {
    strict: true,
    noEmit: true,
    skipLibCheck: false,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    types: [],
    lib: [`lib.es2022.d.ts`, `lib.dom.d.ts`]
  },
  14: {
    strict: true,
    noEmit: true,
    skipLibCheck: false,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    types: [],
    lib: [`lib.es2022.d.ts`, `lib.dom.d.ts`],
    paths: { "markdown-it": [typesFor14] }
  }
} satisfies Record<number, ts.CompilerOptions>;

const ours = (fileName: string): boolean =>
  fileName === consumer || fileName.startsWith(`${root}/packages/`);

// Type-checks `rootName`, which may be a file given here rather than on disk, and returns the errors in our files with the files the program read.
const check = (
  options: ts.CompilerOptions,
  rootName: string,
  virtual: Record<string, string> = {}
): { errors: string[]; files: string[] } => {
  const given = new Map(Object.entries(virtual));
  const base = ts.createCompilerHost(options);
  const host: ts.CompilerHost = {
    ...base,
    fileExists: (fileName) => given.has(fileName) || base.fileExists(fileName),
    readFile: (fileName) => given.get(fileName) ?? base.readFile(fileName),
    getSourceFile: (fileName, language, ...rest) => {
      const text = given.get(fileName);
      return text === undefined
        ? base.getSourceFile(fileName, language, ...rest)
        : ts.createSourceFile(fileName, text, language);
    }
  };
  const program = ts.createProgram([rootName], options, host);
  const errors = ts
    .getPreEmitDiagnostics(program)
    .filter(({ file }) => file === undefined || ours(file.fileName))
    .map(({ file, start, messageText }) => {
      const where = file
        ? `${file.fileName.slice(root.length + 1)}:${file.getLineAndCharacterOfPosition(start ?? 0).line + 1}`
        : `(program)`;
      return `${where}: ${ts.flattenDiagnosticMessageText(messageText, `\n`)}`;
    });
  return {
    errors,
    files: program.getSourceFiles().map(({ fileName }) => fileName)
  };
};

describe.each([15, 14] as const)(`markdown-it %i's types`, (major) => {
  const options = majors[major];

  it(`accept the declarations of the preset and every plugin`, () => {
    const { errors, files } = check(options, consumer);
    expect(errors).toEqual([]);
    // The types the program read are the major's, and only those.
    expect(files).toContain(major === 15 ? typesFor15 : typesFor14);
    expect(files).not.toContain(major === 15 ? typesFor14 : typesFor15);
  }, 30_000);

  // The check can fail: a declaration that names what only the other major's types have is an error here.
  it(`refuse a declaration that names what only the other major has`, () => {
    const control = `${root}/packages/control/index.d.mts`;
    const onlyIn14 = `import type { PluginSimple } from "markdown-it";\nexport declare const plugin: PluginSimple;\n`;
    const onlyIn15 = `import type { Token } from "markdown-it";\nexport declare const token: Token;\n`;
    const [missing, present] =
      major === 15 ? [onlyIn14, onlyIn15] : [onlyIn15, onlyIn14];
    expect(check(options, control, { [control]: missing }).errors).not.toEqual(
      []
    );
    expect(check(options, control, { [control]: present }).errors).toEqual([]);
  }, 30_000);
});
