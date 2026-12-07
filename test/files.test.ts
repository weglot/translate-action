import path from "path";
import os from "os";
import {
  assertNoOutputCollisions,
  getOutputPath,
  getSourceRoot,
  resolveSourceFiles,
} from "../lib/files.js";

describe("getOutputPath", () => {
  const workspace = path.join(os.tmpdir(), "translate-action-test-workspace");

  it("replaces language in filename (en.json -> fr.json)", () => {
    const out = getOutputPath("locales/en.json", "fr", "en", "", workspace);
    expect(out).toBe(path.join(workspace, "locales", "fr.json"));
  });

  it("replaces language in directory segment (locales/en/main.json -> locales/fr/main.json)", () => {
    const out = getOutputPath(
      "locales/en/main.json",
      "fr",
      "en",
      "",
      workspace
    );
    expect(out).toBe(path.join(workspace, "locales", "fr", "main.json"));
  });

  it("keeps the language folder under output_dir when provided", () => {
    const out = getOutputPath(
      "locales/en/main.json",
      "fr",
      "en",
      "translated",
      workspace
    );
    expect(out).toBe(path.join(workspace, "translated", "fr", "main.json"));
  });

  it("never writes two target languages to the same file under output_dir", () => {
    const outs = ["fr", "de", "es"].map(lang =>
      getOutputPath(
        "locales/en/common.json",
        lang,
        "en",
        "dist/locales",
        workspace,
        "locales"
      )
    );
    expect(new Set(outs).size).toBe(3);
  });

  it("keeps sub-folders below the glob root under output_dir", () => {
    const a = getOutputPath(
      "locales/en.json",
      "fr",
      "en",
      "dist",
      workspace,
      "locales"
    );
    const b = getOutputPath(
      "locales/admin/en.json",
      "fr",
      "en",
      "dist",
      workspace,
      "locales"
    );
    expect(a).toBe(path.join(workspace, "dist", "fr.json"));
    expect(b).toBe(path.join(workspace, "dist", "admin", "fr.json"));
  });

  it("derives the source root from the source-path glob", () => {
    expect(getSourceRoot("locales/**/*.json", workspace)).toBe("locales");
    expect(getSourceRoot("public/locales/en/*.json", workspace)).toBe(
      path.join("public", "locales", "en")
    );
    expect(getSourceRoot("messages/fr.json", workspace)).toBe("messages");
    expect(getSourceRoot("strings.json", workspace)).toBe("");
  });

  it("stops the source root at a brace group that contains a separator", () => {
    expect(getSourceRoot("{a/b,c}/*.json", workspace)).toBe("");
    expect(getSourceRoot("locales/{en,admin/en}/*.json", workspace)).toBe(
      "locales"
    );
    expect(getSourceRoot("locales/en/{a,b}.json", workspace)).toBe(
      path.join("locales", "en")
    );
    const root = getSourceRoot("locales/{en,admin/en}/*.json", workspace);
    const a = getOutputPath(
      "locales/en/common.json",
      "fr",
      "en",
      "dist",
      workspace,
      root
    );
    const b = getOutputPath(
      "locales/admin/en/common.json",
      "fr",
      "en",
      "dist",
      workspace,
      root
    );
    expect(a).toBe(path.join(workspace, "dist", "fr", "common.json"));
    expect(b).toBe(path.join(workspace, "dist", "admin", "fr", "common.json"));
  });

  it("does not duplicate directory when output_dir matches source dirname", () => {
    const out = getOutputPath(
      "messages/fr.json",
      "en",
      "fr",
      "messages",
      workspace
    );
    expect(out).toBe(path.join(workspace, "messages", "en.json"));
  });

  it("suffixes filename with target language when source language does not appear in path or filename", () => {
    const out = getOutputPath("locales/main.json", "fr", "en", "", workspace);
    expect(out).toBe(path.join(workspace, "locales", "main-fr.json"));
  });

  it("suffixes a top-level file when source language is absent from the name", () => {
    const out = getOutputPath("strings.json", "de", "en", "", workspace);
    expect(out).toBe(path.join(workspace, "strings-de.json"));
  });
});

describe("resolveSourceFiles", () => {
  const workspace = path.resolve(__dirname, "..");

  it("resolves a single file path (literal)", async () => {
    const files = await resolveSourceFiles(
      path.join("test", "fixtures", "locales", "en.json"),
      workspace
    );
    expect(files.length).toBe(1);
    expect(files[0]).toBe(
      path.join(workspace, "test", "fixtures", "locales", "en.json")
    );
  });

  it("resolves glob pattern and returns sorted paths", async () => {
    const files = await resolveSourceFiles(
      path.join("test", "fixtures", "**", "*.json"),
      workspace
    );
    expect(Array.isArray(files)).toBe(true);
    expect(files.length).toBeGreaterThanOrEqual(1);
    const sorted = [...files].sort();
    expect(files).toEqual(sorted);
  });

  it("rejects a path that resolves outside the workspace after glob expansion", async () => {
    const outsideWorkspace = path.resolve(workspace, "..");
    await expect(
      resolveSourceFiles(outsideWorkspace, workspace)
    ).rejects.toThrow("outside the workspace boundary");
  });
});

describe("assertNoOutputCollisions", () => {
  const workspace = path.join(os.tmpdir(), "translate-action-test-workspace");

  it("accepts distinct output paths", () => {
    const outputs = ["fr", "de"].map(lang => ({
      source: "locales/en/common.json",
      lang,
      outPath: getOutputPath(
        "locales/en/common.json",
        lang,
        "en",
        "dist/locales",
        workspace,
        "locales"
      ),
    }));
    expect(() => assertNoOutputCollisions(outputs, workspace)).not.toThrow();
  });

  it("fails with a clear error when two outputs land on the same file", () => {
    const outPath = path.join(workspace, "dist", "fr.json");
    const outputs = [
      { source: "locales/en.json", lang: "fr", outPath },
      { source: "locales/admin/en.json", lang: "fr", outPath },
    ];
    expect(() => assertNoOutputCollisions(outputs, workspace)).toThrow(
      `Two translations would be written to the same file "${path.join("dist", "fr.json")}": ` +
        "locales/en.json -> fr and locales/admin/en.json -> fr."
    );
  });
});
