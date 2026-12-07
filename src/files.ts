import path from "path";
import { glob, hasMagic } from "glob";

export function assertWithinWorkspace(
  workspace: string,
  filePath: string
): void {
  const resolved = path.resolve(filePath);
  const root = path.resolve(workspace);
  if (resolved !== root && !resolved.startsWith(root + path.sep)) {
    throw new Error(
      `Path "${resolved}" is outside the workspace boundary "${root}".`
    );
  }
}

export async function resolveSourceFiles(
  sourcePath: string,
  workspace: string
): Promise<string[]> {
  const pattern = path.isAbsolute(sourcePath)
    ? sourcePath
    : path.join(workspace, sourcePath);
  assertWithinWorkspace(workspace, pattern);
  const files = await glob(pattern, { nodir: true, absolute: true });
  for (const file of files) {
    assertWithinWorkspace(workspace, file);
  }
  return files.sort();
}

/**
 * Directory (relative to the workspace) that a source-path glob starts from:
 * the segments before the first glob pattern, or the parent dir of a literal path.
 * A brace group can contain separators ({a/b,c}), so the root also stops at the
 * first segment with a brace in it.
 */
export function getSourceRoot(sourcePath: string, workspace: string): string {
  const pattern = path.isAbsolute(sourcePath)
    ? path.relative(workspace, sourcePath)
    : path.normalize(sourcePath);
  const segments = pattern.split(path.sep).filter(s => s && s !== ".");
  const firstMagic = segments.findIndex(
    seg => /[{}]/.test(seg) || hasMagic(seg, { magicalBraces: true })
  );
  return (
    firstMagic === -1 ? segments.slice(0, -1) : segments.slice(0, firstMagic)
  ).join(path.sep);
}

export function getOutputPath(
  sourceRelativePath: string,
  targetLang: string,
  sourceLang: string,
  outputDir: string,
  workspace: string,
  sourceRoot?: string
): string {
  const segments = sourceRelativePath.split(path.sep);
  const newSegments = segments.map(seg => {
    if (seg === sourceLang) {
      return targetLang;
    }
    const base = path.basename(seg, path.extname(seg));
    if (base === sourceLang) {
      return targetLang + path.extname(seg);
    }
    return seg;
  });

  const unchanged =
    newSegments.length === segments.length &&
    newSegments.every((seg, i) => seg === segments[i]);

  let finalSegments = newSegments;
  if (unchanged) {
    if (finalSegments.length === 0) {
      finalSegments = [`${targetLang}`];
    } else {
      const last = finalSegments[finalSegments.length - 1];
      const ext = path.extname(last);
      const base = path.basename(last, ext);
      finalSegments = [
        ...finalSegments.slice(0, -1),
        `${base}-${targetLang}${ext}`,
      ];
    }
  }

  const newRelative = finalSegments.join(path.sep);
  const base = outputDir ? path.join(workspace, outputDir) : workspace;
  assertWithinWorkspace(workspace, base);
  let relativeToBase = newRelative;
  if (outputDir) {
    // Drop the directories above the source root, but never the segment that
    // carries the language: otherwise locales/en/common.json would be written
    // to <output-dir>/common.json for every target language.
    const rootDepth =
      sourceRoot === undefined
        ? segments.length - 1
        : sourceRoot.split(path.sep).filter(s => s && s !== ".").length;
    const langIndex = newSegments.findIndex((seg, i) => seg !== segments[i]);
    const start = Math.min(
      rootDepth,
      langIndex === -1 ? rootDepth : langIndex,
      finalSegments.length - 1
    );
    relativeToBase = finalSegments.slice(start).join(path.sep);
  }
  const result = path.join(base, relativeToBase);
  assertWithinWorkspace(workspace, result);
  return result;
}

export interface PlannedOutput {
  source: string;
  lang: string;
  outPath: string;
}

/**
 * Throws if two (source file, target language) pairs would be written to the
 * same output path, which would otherwise overwrite one translation with
 * another without any warning.
 */
export function assertNoOutputCollisions(
  outputs: PlannedOutput[],
  workspace: string
): void {
  const seen = new Map<string, PlannedOutput>();
  for (const output of outputs) {
    const previous = seen.get(output.outPath);
    if (previous) {
      throw new Error(
        `Two translations would be written to the same file ` +
          `"${path.relative(workspace, output.outPath)}": ` +
          `${previous.source} -> ${previous.lang} and ` +
          `${output.source} -> ${output.lang}. ` +
          `Change source-path or output-dir so each file and language ` +
          `gets its own output path.`
      );
    }
    seen.set(output.outPath, output);
  }
}
