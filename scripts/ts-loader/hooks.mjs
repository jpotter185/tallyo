// Finds "@/" imports and imports without an extension the way tsconfig.json
// does, and strips the types with the project's own TypeScript.
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const SRC = new URL("../../src/", import.meta.url);

export async function resolve(specifier, context, nextResolve) {
  const isAlias = specifier.startsWith("@/");
  if (!isAlias && !specifier.startsWith(".")) {
    return nextResolve(specifier, context);
  }
  const url = isAlias
    ? new URL(specifier.slice(2), SRC)
    : new URL(specifier, context.parentURL);
  const found = [`${url.href}.ts`, `${url.href}/index.ts`, url.href].find(
    (href) => /\.\w+$/.test(href) && existsSync(fileURLToPath(href)),
  );
  return found
    ? { url: found, shortCircuit: true }
    : nextResolve(specifier, context);
}

export async function load(url, context, nextLoad) {
  if (!url.startsWith("file:") || !url.endsWith(".ts")) {
    return nextLoad(url, context);
  }
  const { outputText } = ts.transpileModule(
    await readFile(fileURLToPath(url), "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
        inlineSourceMap: true,
      },
    },
  );
  return { format: "module", source: outputText, shortCircuit: true };
}
