# Vitality Score App Store screenshot assets

Generated sets for App Store Connect. Two device families, four panels each.

The PNGs here (sources and rendered panels) are git-ignored because they are too large to
push; only the SVG templates, READMEs and render script are tracked. Back the PNGs up
somewhere shared.

| Panel | Headline |
| --- | --- |
| 01 | Know Your V-Number™ |
| 02 | Track What Moves You |
| 03 | Check In. Take Control. |
| 04 | See Your Progress |

| Family | Output | Size |
| --- | --- | --- |
| `iphone/` | `vitality-iphone-0N.png` | 1242×2688 (6.5-inch portrait) |
| `ipad-13/` | `vitality-ipad-13-0N.png` | 2064×2752 (13-inch iPad) |

## Layout

- `<family>/panel-N.svg` — the template: headline copy, typography, colors, device-frame
  geometry, and the background crop offset.
- `<family>/connected-background.png` — shared background; each panel takes a consecutive
  horizontal slice so the four panels read as one continuous image.
- `<family>/sources/panel-0N.png` — the raw device screenshot the panel frames.

## Rendering

```sh
# From the app root — both families
node docs/app-store-assets/render-store-assets.js

# One family
node docs/app-store-assets/render-store-assets.js --format=iphone
node docs/app-store-assets/render-store-assets.js --format=ipad-13

# Render elsewhere instead of overwriting the existing panels
node docs/app-store-assets/render-store-assets.js --out=/tmp/preview
```

The renderer inlines each SVG's images, rasterizes it in headless Chromium at the exact
App Store dimensions, and writes the PNG **without an alpha channel** — Apple rejects
screenshots that have one.

## Changing copy

Edit the headline `<text>` in the relevant `panel-N.svg` and rerun the renderer. Note the
iPhone panels wrap the headline across two `<text>` lines while the iPad panels use one.

## Replacing a screenshot

Drop a new capture at `<family>/sources/panel-0N.png` at the native size the template's
`#screen` clipPath expects (iPhone 842×1831, iPad 1548×2064) and rerun.

Sources are git-ignored (local only), so a missing one is an error. To bootstrap it back out of the
final panel:

```sh
node docs/app-store-assets/render-store-assets.js --recover-sources
```

This is opt-in because it is **not idempotent** — cropping re-bakes the frame's rounded
corners and border, so repeated recover/render cycles drift at those edges (~0.7% of pixels
per cycle). Use it to recover a lost source, then stop.
