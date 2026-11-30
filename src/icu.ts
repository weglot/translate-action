// In ICU MessageFormat, an apostrophe directly before "<" or "{" opens a quoted
// literal, so an elision like "l'<link>" swallows the apostrophe and prints the
// tag as raw text. Only apostrophes that follow a letter are elisions; a quote
// preceded by a space or another apostrophe (e.g. "'</head>'", "''<b>") is
// intentional and left untouched.
export function fixElisionBeforeIcuSyntax(value: string): string {
  return value.replace(/(?<=\p{L})'(?=[<{])/gu, "’");
}
