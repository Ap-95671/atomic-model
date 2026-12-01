# Release process

The package manifests use the historical alpha version `3.0.0a1` / `3.0.0-alpha.1`. The changelog also records 3.1 through 3.4 development increments. Use a descriptive development preview name for the redesigned workspace and Live Atom candidate. The next proposed release identifier is `v3.5.0-alpha.1`; reconcile both manifests and any runtime version output before minting a public tag. A draft preview can point at the reviewed commit while the version and licensing decisions remain open.

## Verify a clean candidate

1. Review [integration PR #12](https://github.com/Ap-95671/atomic-model/pull/12), including the stacked history and production base. Build from its exact development SHA in a clean checkout.
2. Run the Python tests, pip consistency, browser-science suite, both frontend builds, Chrome browser suites, standalone wheel checks and optional chemistry examples. Record the hosted CI result and any browser skips.
3. Review [scientific methods](SCIENTIFIC_METHODS.md), [limitations](LIMITATIONS.md), [data sources](../data/SOURCES.md) and the candidate’s screenshots. Preserve the numerical context for every benchmark.
4. Prepare draft notes with model boundaries, installation commands, evidence and the tested browser list. Confirm package/runtime version strings and applicable project, dependency and data notices with the owner before publication. [License inventory](LICENSE_REVIEW.md)

## Production integration

Production source is `codex/cloudflare-pages-demo`. Obtain owner authorization before merging a verified candidate into that branch. Cloudflare Pages builds from `frontend` with `npm ci && npm run build:pages` and publishes `dist-pages`. Record the exact merge SHA and the preceding deploy for rollback. Observe the independent HTTPS workflow and verify the expected SHA, CSP and immutable dataset hashes.

```bash
git fetch origin codex/cloudflare-pages-demo
production_sha=$(git rev-parse FETCH_HEAD)
node scripts/check_public_build.mjs https://quantum-atom-lab-ap95671.pages.dev/ "$production_sha"
QAL_STATIC_TEST=1 QAL_TEST_URL=https://quantum-atom-lab-ap95671.pages.dev npm --prefix frontend run test:e2e
```

Open the homepage, Atomic Explorer and Live Atom against the production site. Verify navigation, dataset loading, execution labels and browser error logs. Compare the SHA in [production build metadata](https://quantum-atom-lab-ap95671.pages.dev/build-info.json). If the deploy fails verification, keep or restore the preceding successful deployment through the Cloudflare Pages deployment controls and record the cause. [Cloudflare configuration](CLOUDFLARE_PAGES.md)

After a verified integration, the repository owner can bring `main` up to date by reviewing a separate synchronization PR. GitHub reads the default branch for issue forms and the repository landing page. Review the current roadmap and licensing status before publishing a final release.
