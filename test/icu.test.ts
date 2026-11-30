import { fixElisionBeforeIcuSyntax } from "../lib/icu.js";

describe("fixElisionBeforeIcuSyntax", () => {
  it.each([
    [
      "rendez-vous dans l'<link>onglet Slugs</link>.",
      "rendez-vous dans l’<link>onglet Slugs</link>.",
    ],
    ["qu'<b>{role}</b>", "qu’<b>{role}</b>"],
    ["qu'<bold>Admin</bold>", "qu’<bold>Admin</bold>"],
    ["l'<strong>icône Webflow</strong>", "l’<strong>icône Webflow</strong>"],
    ["l'{count} éléments", "l’{count} éléments"],
    ["d'<a>ici</a> et l'<b>là</b>", "d’<a>ici</a> et l’<b>là</b>"],
  ])("replaces elision apostrophe in %j", (input, expected) => {
    expect(fixElisionBeforeIcuSyntax(input)).toBe(expected);
  });

  it.each([
    "Ajoutez ce code avant '</head>'.",
    "Utilisez '{' pour ouvrir",
    "'<b>' au début",
    "l''<b>Admin</b>",
    "l'onglet Slugs",
    "C'est {count}",
    "Hello <b>world</b>",
  ])("leaves %j unchanged", input => {
    expect(fixElisionBeforeIcuSyntax(input)).toBe(input);
  });
});
