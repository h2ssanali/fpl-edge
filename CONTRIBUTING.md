# Contributing to ARKILO

Thanks for helping. Bug reports, ideas, code, tests and translations are all welcome. You can write issues in English or Arabic.

## Ways to help

- **Report a bug** with the [bug report template](https://github.com/h2ssanali/fpl-edge/issues/new?template=bug_report.yml). Include your gameweek, the screen, and your team ID if you are comfortable sharing it.
- **Suggest a feature** with the [feature request template](https://github.com/h2ssanali/fpl-edge/issues/new?template=feature_request.yml).
- **Pick an issue.** Ones labelled [`good first issue`](https://github.com/h2ssanali/fpl-edge/labels/good%20first%20issue) are small and well scoped. Comment on one before you start so two people don't do the same work.
- **Improve translations.** All interface text lives in `src/i18n.tsx`, with Arabic and English side by side.

## Development setup

Requires Node.js 22 or newer.

```bash
git clone https://github.com/h2ssanali/fpl-edge.git
cd fpl-edge
npm install
npm run data:pull   # latest data from the `data` branch
npm run dev         # http://localhost:5173/fpl-edge/
```

Before you open a pull request:

```bash
npm test            # Vitest
npm run build       # type-check + production build
```

CI runs the same checks on every pull request.

## Guidelines

- **Keep the engine pure.** Code in `src/engine/` is plain TypeScript with no React, DOM or network calls, so it can be tested and reused. Add or update tests in `src/engine/*.test.ts` when you change a model.
- **Explain recommendations.** Every recommendation the app shows needs a human-readable reason. A new model output should come with one.
- **Both languages.** Any new interface text needs an Arabic and an English string in `src/i18n.tsx`. If you don't speak Arabic, add the English text and say so in the PR, and we'll add the translation.
- **Be polite to the FPL API.** Keep requests batched and throttled in `scripts/fetch-data.mjs`. Never add an endpoint that sends anything back to FPL or needs a login.
- **Don't commit data.** Files in `public/data/` live on the `data` branch and are updated by GitHub Actions.
- **Small pull requests.** One change per PR, with a short description and a screenshot for UI changes.

## Code of conduct

Be kind and assume good faith. See [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## License

ARKILO is licensed under the [GNU AGPL v3.0](LICENSE). By contributing, you agree that your contributions are licensed under the same license, and that the maintainer may also offer them under other licence terms (for example, a commercial licence) so the project can stay sustainable.
