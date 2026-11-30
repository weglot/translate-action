# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

## [Unreleased]

### Fixed
- Straight apostrophe produced by an elision right before an ICU tag or argument (e.g. `l'<link>`) is written as `’` so the message stays valid ICU (#90)

## [0.1.0] - 2025-04-08

### Added
- Initial release
- Translate JSON localization files via the Weglot API (`files` mode)
- `pr` mode: push translations to a deterministic branch and open/update a PR
- `/update` comment trigger to refresh translations on an open PR
- Glob support for `source-path`
- `output-dir` and `languages` inputs
