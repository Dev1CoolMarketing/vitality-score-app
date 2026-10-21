/**
 * Renders the Vitality Score App Store screenshot set from the panel SVG
 * templates. Each `<family>/panel-N.svg` is the template; this script inlines
 * its referenced images, rasterizes it in headless Chromium at the exact
 * App Store dimensions, and writes an alpha-free PNG.
 *
 *   node docs/app-store-assets/render-store-assets.js                  # both families
 *   node docs/app-store-assets/render-store-assets.js --format=iphone
 *   node docs/app-store-assets/render-store-assets.js --format=ipad-13
 *   node docs/app-store-assets/render-store-assets.js --format=vigor/iphone
 *   node docs/app-store-assets/render-store-assets.js --out=/some/dir
 *
 * Device screens live in `<family>/sources/panel-0N.png` and are git-ignored (local only). A
 * missing source is an error unless --recover-sources is passed, which crops it
 * back out of the existing final PNG (see ensureSource for the caveat).
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('../../node_modules/@playwright/test');
const { PNG } = require('../../node_modules/pngjs');

const allFamilies = [
  {
    format: 'iphone',
    width: 1242,
    height: 2688,
    outputName: (order) => `vitality-iphone-${order}.png`,
  },
  {
    format: 'ipad-13',
    width: 2064,
    height: 2752,
    outputName: (order) => `vitality-ipad-13-${order}.png`,
  },
  // Vigor™ variant of the same app. iPhone is the Dynamic Island (large) size.
  {
    format: 'vigor/iphone',
    width: 1320,
    height: 2868,
    outputName: (order) => `vigor-iphone-${order}.png`,
  },
  // Every other portrait iPhone size App Store Connect accepts, scaled from the 6.9" templates.
  ...[
    [1290, 2796],
    [1260, 2736],
    [1284, 2778],
    [1242, 2688],
    [1179, 2556],
  ].map(([width, height]) => ({
    format: `vigor/iphone-${width}x${height}`,
    width,
    height,
    outputName: (order) => `vigor-iphone-${width}x${height}-${order}.png`,
  })),
  // App Store Connect's iPhone 6.1"/6.3" slot (Dynamic Island medium) wants its own size.
  {
    format: 'vigor/iphone-6.3',
    width: 1206,
    height: 2622,
    outputName: (order) => `vigor-iphone-6.3-${order}.png`,
  },
  {
    format: 'vigor/ipad-13',
    width: 2064,
    height: 2752,
    outputName: (order) => `vigor-ipad-13-${order}.png`,
  },
  // Google Play: 9:16 at >=1080px keeps them eligible for promotion; frameless, per Play's guidance.
  {
    format: 'vigor/play-phone',
    width: 1080,
    height: 1920,
    outputName: (order) => `vigor-play-phone-${order}.png`,
  },
  {
    format: 'vigor/play-tablet',
    width: 1440,
    height: 2560,
    outputName: (order) => `vigor-play-tablet-${order}.png`,
  },
  {
    format: 'vigor/play-feature',
    width: 1024,
    height: 500,
    panels: ['01'],
    outputName: () => 'vigor-play-feature-graphic.png',
  },
];
const panels = ['01', '02', '03', '04'];

const argumentValue = (name) =>
  process.argv.find((argument) => argument.startsWith(`--${name}=`))?.split('=')[1];

const requestedFormat = argumentValue('format');
const requestedOutput = argumentValue('out');
const recoverSources = process.argv.includes('--recover-sources');
const families = requestedFormat
  ? allFamilies.filter((family) => family.format === requestedFormat)
  : allFamilies;

if (!families.length) {
  throw new Error(
    `Unknown format: ${requestedFormat}. Use one of: ${allFamilies.map((family) => family.format).join(', ')}.`,
  );
}

/**
 * The device screen rect, read from the template's own `#screen` clipPath so it
 * can never drift out of sync with the layout.
 */
function readScreenRect(svg, svgPath) {
  const clip = svg.match(/<clipPath id="screen">\s*<rect([^/]*)\/>/);
  if (!clip) throw new Error(`No <clipPath id="screen"> rect in ${svgPath}`);

  const rect = Object.fromEntries(
    ['x', 'y', 'width', 'height'].map((attribute) => {
      const found = clip[1].match(new RegExp(`\\b${attribute}="([\\d.]+)"`));
      if (!found) throw new Error(`Screen rect in ${svgPath} has no ${attribute}`);
      return [attribute, Number(found[1])];
    }),
  );
  return rect;
}

/**
 * Recover a device screen by cropping it back out of a committed final panel.
 *
 * Opt-in via --recover-sources, because it is not idempotent: the crop re-bakes
 * the frame's rounded corners and border, so repeated recover/render cycles
 * accumulate drift at those edges. Use it only to bootstrap a missing source,
 * then commit the result.
 */
function ensureSource(family, order, sourcePath, screen) {
  if (fs.existsSync(sourcePath)) return sourcePath;

  if (!recoverSources) {
    throw new Error(
      `Missing ${path.relative(__dirname, sourcePath)}. Add the device screenshot, or ` +
        `rerun with --recover-sources to crop it out of the committed final panel.`,
    );
  }

  const finalPath = path.join(__dirname, family.format, family.outputName(order));
  if (!fs.existsSync(finalPath)) {
    throw new Error(`Missing both ${sourcePath} and ${finalPath}; cannot recover the screen.`);
  }

  const composite = PNG.sync.read(fs.readFileSync(finalPath));
  const { x, y, width, height } = screen;
  if (x + width > composite.width || y + height > composite.height) {
    throw new Error(`Screen rect falls outside ${finalPath}`);
  }

  const cropped = new PNG({ width, height });
  PNG.bitblt(composite, cropped, x, y, width, height, 0, 0);
  fs.mkdirSync(path.dirname(sourcePath), { recursive: true });
  fs.writeFileSync(sourcePath, PNG.sync.write(cropped));
  console.log(`recovered ${path.relative(__dirname, sourcePath)} (${width}x${height})`);
  return sourcePath;
}

/** Inline every local <image href> as a data URI so file:// subresources load. */
function buildDocument(family, order) {
  const svgPath = path.join(__dirname, family.format, `panel-${Number(order)}.svg`);
  const template = fs.readFileSync(svgPath, 'utf8');
  const screen = readScreenRect(template, svgPath);

  const svg = template.replace(
    /href="(?!data:)([^"]+)"/g,
    (match, reference) => {
      const referencePath = path.join(__dirname, family.format, reference);
      const resolved = reference.startsWith('sources/')
        ? ensureSource(family, order, referencePath, screen)
        : referencePath;
      const encoded = fs.readFileSync(resolved).toString('base64');
      return `href="data:image/png;base64,${encoded}"`;
    },
  );

  return `<!doctype html><meta charset="utf-8"><style>
    html,body{margin:0;padding:0;background:#06110b;overflow:hidden}
    svg{display:block}
  </style>${svg}`;
}

/** Apple rejects screenshots with an alpha channel; re-encode as RGB. */
function writeWithoutAlpha(buffer, outputPath) {
  const image = PNG.sync.read(buffer);
  fs.writeFileSync(
    outputPath,
    PNG.sync.write(image, { colorType: 2, inputHasAlpha: true }),
  );
}

(async () => {
  const outputDirectory = requestedOutput ? path.resolve(process.cwd(), requestedOutput) : null;
  const browser = await chromium.launch({ headless: true });

  for (const family of families) {
    const targetDirectory = outputDirectory ?? path.join(__dirname, family.format);
    fs.mkdirSync(targetDirectory, { recursive: true });

    for (const order of family.panels ?? panels) {
      const page = await browser.newPage({
        viewport: { width: family.width, height: family.height },
        deviceScaleFactor: 1,
      });
      await page.setContent(buildDocument(family, order), { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready);

      const buffer = await page.screenshot({ type: 'png' });
      const outputPath = path.join(targetDirectory, family.outputName(order));
      writeWithoutAlpha(buffer, outputPath);
      await page.close();

      console.log(`rendered ${family.outputName(order)} (${family.width}x${family.height})`);
    }
  }

  await browser.close();
})();
