# AGENTS.md

Wrapped for LinkedIn turns a LinkedIn analytics Excel export into year-in-review story cards. See `README.md` for features and setup.

## Layout

- `site/` is the React 19, TypeScript, and Vite app. It deploys as a Render static site.
- `render.yaml` defines the static site.

The root `package.json` is not used for development. Run npm commands in `site/`.

## Commands

Run these before you commit:

```bash
cd site && npx prettier --check . && npm run lint && npm test && npm run build
```

Start the site with `bin/preview.sh`.

After you change `site/og/og-image.html`, run `npm run og` in `site/` and commit the new `site/public/images/og-image.png`.

`site/fixtures/all-badges.xlsx` is a mock export that earns every badge. After you change a badge rule or the export format, run `npm run fixtures` in `site/` and commit the new file.

## Site conventions

- Import with the path aliases in `site/tsconfig.app.json`, such as `@components`, `@utils`, and `@exports`.
- Put Excel parsing in `site/src/utils/excel/`. Each sheet has its own parser.
- Put styles in `site/src/styles/`, one CSS file per component. Use the shared tokens in `site/src/index.css` for colors and fonts.
- Put tests next to the file they test, as `*.test.ts`. The site uses Vitest.
- `site/src/README.md` describes the architecture. `site/src/exports/README.md` describes the PNG and PDF export system. Update them when you change that code.

## Privacy

The analytics file must stay in the browser. Do not send file contents or any other user data to a server. The site has no backend.

## Writing

Use Conventional Commits, such as `feat:`, `fix:`, and `style:`. Write commit messages, comments, and docs in plain English with short sentences.
