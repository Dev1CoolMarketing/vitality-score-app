# Vitality Score 13-inch iPad App Store screenshot set

Panel order:

1. Know Your V-Number™ — completed V-Number home screen
2. Track What Moves You — daily tracking screen
3. Check In. Take Control. — guided assessment screen
4. See Your Progress — trends screen

All four PNGs are 2064×2752, use consecutive crops from the shared connected background, and contain no alpha channel.

## Rendering

`panel-N.svg` is the template; `sources/panel-0N.png` is the device screenshot it frames.
Edit the SVG, then rerun the renderer from the app root:

```sh
node docs/app-store-assets/render-store-assets.js --format=ipad-13
```

See [../README.md](../README.md) for the full workflow.
