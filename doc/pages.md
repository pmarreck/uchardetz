# Rebuild the interactive README

From the repository root, use the pinned flake. The browser check needs Node.js and Chromium on PATH.

```sh
nix build .#pages
node web/verify.mjs result/README.html
```

Open `result/README.html` directly. The detector, terminal, synthetic files and notices are embedded. For screenshots of all three viewport sizes set `PREVIEW` to an existing temporary directory before running the browser check.

Edit the opening, console session, caveat and build section in [README.md](../README.md). Keep their order. The page generator renders those blocks with Pandoc. Edit the sample texts and byte groups in [fixtures.json](../web/fixtures.json). The build checks each fixture’s decoding and compares every nonempty prefix against the native CLI. The static results table comes from that CLI.

The page runs the library’s C API through a WASI reactor. [controls.mjs](../web/controls.mjs) handles the bounded file prompt and reset. [app.mjs](../web/app.mjs) renders the selected bytes and the detector’s answer. Neither accepts real files. The sample names refer to byte arrays that last only for the current page load.

## Publish

Keep the tested source and flake checks on the dedicated `gh-pages` branch. Deploy the contents of the Pages output to its `docs/` directory, including `.nojekyll`, `index.html`, `README.html`, `icon.png` and `card.png`. Compare the staged files with the Nix output before pushing. Keep the branch history and any domain settings. The generated files stay off the default branch.

After deployment, compare the served file to the build, then run the browser check against the site.

```sh
url=https://pmarreck.github.io/uchardetz/README.html
curl -fsSL "$url" | cmp - result/README.html
node web/verify.mjs "$url"
```
