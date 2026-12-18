# Third-Party Notices and Licenses

Knot redistributes or compiles against the following third-party open-source software.
All production npm dependencies in `package.json` use permissive OSI-approved licenses.

## 1. Binary Runtime Notices (Electron & Chromium)

- **Electron `v45.4.1`** (MIT) — Copyright (c) Electron contributors / OpenJS Foundation. Included in packaged releases as `LICENSE.electron.txt`.
- **Chromium & Node.js** — Multi-licensed open-source notices for bundled Chromium/V8/SQLite components are distributed inside packaged binary artifacts as `LICENSES.chromium.html`.

## 2. Direct Production Dependencies

| Package | Version | License | Source / URL |
|---|---:|---|---|
| `chokidar` | 6.0.0 | MIT | https://github.com/paulmillr/chokidar |
| `clsx` | 2.1.1 | MIT | lukeed/clsx |
| `diff` | 9.0.0 | BSD-3-Clause | https://github.com/kpdecker/jsdiff |
| `lucide-react` | 1.77.0 | ISC | https://github.com/lucide-icons/lucide |
| `react` | 19.3.1 | MIT | https://github.com/react/react |
| `react-dom` | 19.3.1 | MIT | https://github.com/react/react |
| `react-markdown` | 10.1.0 | MIT | remarkjs/react-markdown |
| `remark-gfm` | 4.0.1 | MIT | remarkjs/remark-gfm |
| `tailwind-merge` | 3.7.3 | MIT | https://github.com/dcastil/tailwind-merge |

Note: In `electron-builder.json`, only `chokidar`, `readdirp`, and `diff` remain externalized under `app.asar/node_modules/`; React, Lucide Icons, Tailwind utility helpers, and Markdown packages are compiled into `dist/renderer/`.

## 3. Complete Runtime Dependency Inventory (108 packages)

License summary across all transitive runtime npm packages: `BSD-3-Clause` (1), `ISC` (2), `MIT` (105).

| Package | Version | License |
|---|---:|---|
| `@types/debug` | 4.1.13 | MIT |
| `@types/estree` | 1.0.10 | MIT |
| `@types/estree-jsx` | 1.0.5 | MIT |
| `@types/hast` | 3.0.5 | MIT |
| `@types/mdast` | 4.0.4 | MIT |
| `@types/ms` | 2.1.0 | MIT |
| `@types/unist` | 3.0.3 | MIT |
| `@ungap/structured-clone` | 1.4.0 | ISC |
| `bail` | 2.0.2 | MIT |
| `ccount` | 2.0.1 | MIT |
| `character-entities` | 2.0.2 | MIT |
| `character-entities-html4` | 2.1.0 | MIT |
| `character-entities-legacy` | 3.0.0 | MIT |
| `character-reference-invalid` | 2.0.1 | MIT |
| `chokidar` | 6.0.0 | MIT |
| `clsx` | 2.1.1 | MIT |
| `comma-separated-tokens` | 2.0.3 | MIT |
| `debug` | 4.4.3 | MIT |
| `decode-named-character-reference` | 1.3.0 | MIT |
| `dequal` | 2.0.3 | MIT |
| `devlop` | 1.1.0 | MIT |
| `diff` | 9.0.0 | BSD-3-Clause |
| `escape-string-regexp` | 4.0.0 | MIT |
| `estree-util-is-identifier-name` | 3.0.0 | MIT |
| `extend` | 3.0.2 | MIT |
| `hast-util-to-jsx-runtime` | 2.3.7 | MIT |
| `hast-util-whitespace` | 3.0.0 | MIT |
| `html-url-attributes` | 3.0.1 | MIT |
| `inline-style-parser` | 0.2.9 | MIT |
| `is-alphabetical` | 2.0.1 | MIT |
| `is-alphanumerical` | 2.0.1 | MIT |
| `is-decimal` | 2.0.1 | MIT |
| `is-hexadecimal` | 2.0.1 | MIT |
| `is-plain-obj` | 4.1.0 | MIT |
| `longest-streak` | 3.1.0 | MIT |
| `lucide-react` | 1.77.0 | ISC |
| `markdown-table` | 3.1.0 | MIT |
| `mdast-util-find-and-replace` | 3.0.5 | MIT |
| `mdast-util-from-markdown` | 2.1.0 | MIT |
| `mdast-util-gfm` | 3.1.0 | MIT |
| `mdast-util-gfm-autolink-literal` | 2.1.2 | MIT |
| `mdast-util-gfm-footnote` | 2.1.0 | MIT |
| `mdast-util-gfm-strikethrough` | 2.0.1 | MIT |
| `mdast-util-gfm-table` | 2.0.1 | MIT |
| `mdast-util-gfm-task-list-item` | 2.0.1 | MIT |
| `mdast-util-mdx-expression` | 2.0.1 | MIT |
| `mdast-util-mdx-jsx` | 3.2.2 | MIT |
| `mdast-util-mdxjs-esm` | 2.0.1 | MIT |
| `mdast-util-phrasing` | 4.1.0 | MIT |
| `mdast-util-to-hast` | 13.2.2 | MIT |
| `mdast-util-to-markdown` | 2.2.5 | MIT |
| `mdast-util-to-string` | 4.0.0 | MIT |
| `micromark` | 4.0.3 | MIT |
| `micromark-core-commonmark` | 2.0.4 | MIT |
| `micromark-extension-gfm` | 3.0.0 | MIT |
| `micromark-extension-gfm-autolink-literal` | 2.1.0 | MIT |
| `micromark-extension-gfm-footnote` | 2.1.0 | MIT |
| `micromark-extension-gfm-strikethrough` | 2.1.0 | MIT |
| `micromark-extension-gfm-table` | 2.1.2 | MIT |
| `micromark-extension-gfm-tagfilter` | 2.0.0 | MIT |
| `micromark-extension-gfm-task-list-item` | 2.1.0 | MIT |
| `micromark-factory-destination` | 2.0.1 | MIT |
| `micromark-factory-label` | 2.0.1 | MIT |
| `micromark-factory-space` | 2.1.0 | MIT |
| `micromark-factory-title` | 2.0.1 | MIT |
| `micromark-factory-whitespace` | 2.0.1 | MIT |
| `micromark-util-character` | 2.1.1 | MIT |
| `micromark-util-chunked` | 2.0.1 | MIT |
| `micromark-util-classify-character` | 2.0.1 | MIT |
| `micromark-util-combine-extensions` | 2.0.1 | MIT |
| `micromark-util-decode-numeric-character-reference` | 2.0.2 | MIT |
| `micromark-util-decode-string` | 2.0.1 | MIT |
| `micromark-util-edit-map` | 1.0.0 | MIT |
| `micromark-util-encode` | 2.0.1 | MIT |
| `micromark-util-html-tag-name` | 2.0.1 | MIT |
| `micromark-util-normalize-identifier` | 2.0.1 | MIT |
| `micromark-util-resolve-all` | 2.0.1 | MIT |
| `micromark-util-sanitize-uri` | 2.0.1 | MIT |
| `micromark-util-subtokenize` | 2.1.0 | MIT |
| `micromark-util-symbol` | 2.0.1 | MIT |
| `micromark-util-types` | 2.0.3 | MIT |
| `ms` | 2.1.3 | MIT |
| `parse-entities` | 4.0.2 | MIT |
| `property-information` | 7.2.0 | MIT |
| `react` | 19.3.1 | MIT |
| `react-dom` | 19.3.1 | MIT |
| `react-markdown` | 10.1.0 | MIT |
| `readdirp` | 5.1.1 | MIT |
| `remark-gfm` | 4.0.1 | MIT |
| `remark-parse` | 11.0.0 | MIT |
| `remark-rehype` | 11.1.2 | MIT |
| `remark-stringify` | 11.0.0 | MIT |
| `scheduler` | 0.28.0 | MIT |
| `space-separated-tokens` | 2.0.2 | MIT |
| `stringify-entities` | 4.0.5 | MIT |
| `style-to-object` | 2.0.2 | MIT |
| `tailwind-merge` | 3.7.3 | MIT |
| `trim-lines` | 3.0.1 | MIT |
| `trough` | 2.2.0 | MIT |
| `unified` | 11.0.5 | MIT |
| `unist-util-is` | 6.0.1 | MIT |
| `unist-util-position` | 5.0.0 | MIT |
| `unist-util-stringify-position` | 4.0.0 | MIT |
| `unist-util-visit` | 5.2.0 | MIT |
| `unist-util-visit-parents` | 6.1.0 | MIT |
| `vfile` | 6.0.3 | MIT |
| `vfile-message` | 4.0.4 | MIT |
| `zwitch` | 2.0.4 | MIT |

## 4. External Tools (Not Bundled)

Knot integrates with external local developer tools installed and licensed separately by the user:

- Google Antigravity CLI (`agy`)
- Desktop Commander Remote MCP (`@wonderwhy-er/desktop-commander`)
- Git CLI (`git`)
- Node.js (`>=22.13.0` required only when building/developing from source or running `npx` for Desktop Commander)
