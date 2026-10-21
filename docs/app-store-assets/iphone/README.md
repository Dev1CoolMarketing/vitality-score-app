# Vitality Score iPhone App Store screenshot set

Panel order:

1. Know Your V-Number™ — completed V-Number home screen
2. Track What Moves You — daily tracking screen
3. Check In. Take Control. — guided assessment screen
4. See Your Progress — trends screen

All four 1242×2688 panels use consecutive crops from `connected-background.png`, matching Apple's accepted 6.5-inch portrait specification.

## Rendering

`panel-N.svg` is the template; `sources/panel-0N.png` is the device screenshot it frames.
Edit the SVG, then rerun the renderer from the app root:

```sh
node docs/app-store-assets/render-store-assets.js --format=iphone
```

See [../README.md](../README.md) for the full workflow.
