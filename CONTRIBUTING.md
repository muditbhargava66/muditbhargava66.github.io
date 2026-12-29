# Contributing to al-folio

Thank you for considering contributing to al-folio!

## Site development

Use `bundle exec jekyll build` to build the site. Add `math: true` to the front matter of pages that need MathJax. Pages using pseudocode should set `pseudocode: true` instead.

Run `bundle exec ruby test/cache_bust_test.rb` to check stylesheet and asset cache invalidation.
Run `bundle exec ruby test/related_posts_test.rb` to check related post ranking. Related posts are ranked by shared tags and categories, with recency breaking ties. Enable `lsi` in `_config.yml` only if you also intend to restore Jekyll's semantic ranking in the related posts template.

## Books app

The source lives in `books-src`. From that directory, run `npm ci` and `npm run build`. Commit the generated `books-app` files along with source changes. The deployment workflow also builds the app from source.

For browser verification, install Chromium with `npx playwright install chromium`, then run `npm run verify`. To use an installed Chrome instead, set `PLAYWRIGHT_CHROMIUM_CHANNEL=chrome` when running the command.

After building, run `npm run profile` to sample idle WebGL draw calls with and without reduced motion. Results depend on the browser and graphics hardware.

Open the app with `?shelfDiagnostics=1` to update the canvas data attributes with rendering and collision diagnostics. The browser checks also use `window.__PRESS_LIBRARY__` for state inspection.

## Pull Requests

We welcome your pull requests (PRs).
For minor fixes (e.g., documentation improvements), feel free to submit a PR directly.
If you would like to implement a new feature or a bug, please make sure you (or someone else) has opened an appropriate issue first; in your PR, please mention the issue it addresses.

Note that since [#2048](https://github.com/alshedivat/al-folio/pull/2048) al-folio uses the [prettier formatter](https://prettier.io/) for its code, meaning all new submitted code must conform to its standard. If you don't have `prettier` installed for your setup and the `prettier` code check fails when submitting a PR, you can check the referred failed action in our repo. In that action there will be an artifact with an HTML diff showing the needed changes.

## Issues

We use GitHub issues to track bugs and feature requests.
Before submitting an issue, please make sure:

1. You have read [the FAQ section](FAQ.md) of the README and your question is NOT addressed there.
2. You have done your best to ensure that your issue is NOT a duplicate of one of [the previous issues](https://github.com/alshedivat/al-folio/issues).
3. Your issue is either a bug (unexpected/undesirable behavior) or a feature request.
   If it is just a question, please ask it in the [Discussions](https://github.com/alshedivat/al-folio/discussions) forum.

When submitting an issue, please make sure to use the appropriate template.

## License

By contributing to al-folio, you agree that your contributions will be licensed
under the LICENSE file in the root directory of the source tree.
