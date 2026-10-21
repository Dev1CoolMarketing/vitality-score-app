# Vigor™ store screenshot sets

Marketing panels for the Vigor™ variant (`com.coolinc.vigorscore`). Each set is four panels in
order — Know Your V-Number™, Track What Moves You, Check In. Take Control., See Your Progress —
cut from one shared background, so the panels read as a continuous strip in the store.

| Store | Folder | Output | Size |
| --- | --- | --- | --- |
| App Store, iPhone 6.9" (Dynamic Island large) | `iphone/` | `vigor-iphone-0N.png` | 1320×2868 |
| App Store, iPhone 6.1"/6.3" (Dynamic Island medium) | `iphone-6.3/` | `vigor-iphone-6.3-0N.png` | 1206×2622 |
| App Store, other accepted iPhone sizes | `iphone-<W>x<H>/` | `vigor-iphone-<W>x<H>-0N.png` | 1290×2796, 1260×2736, 1284×2778, 1242×2688, 1179×2556 |
| App Store, iPad 13-inch | `ipad-13/` | `vigor-ipad-13-0N.png` | 2064×2752 |
| Google Play, phone | `play-phone/` | `vigor-play-phone-0N.png` | 1080×1920 (9:16) |
| Google Play, tablet | `play-tablet/` | `vigor-play-tablet-0N.png` | 1440×2560 (9:16) |
| Google Play, feature graphic | `play-feature/` | `vigor-play-feature-graphic.png` | 1024×500 |

All outputs are RGB PNGs with no alpha channel, which both stores require.

## Store-specific choices

- **App Store** panels keep the device's real status bar (clean 9:41 override) inside a framed screen.
- **Google Play** panels drop the device frame (Play discourages device imagery) and remove the
  iOS status bar: the screen is cropped below row 96 and the remaining status-bar strip is painted
  with the app's own background (`#0f140e`). Panel 3 uses split masks so its close button stays whole.
  Headline blocks stay under 20% of the image height, and the 9:16 ≥1080px phone set keeps the
  listing eligible for Play's screenshot-based promotion.

## Sources

`iphone/sources/panel-0N.png` (iPhone 16 Pro Max, 1320×2868) and `ipad-13/sources/panel-0N.png`
(iPad Pro 13-inch, 2064×2752) are simulator captures of the Vigor dev build, with the status bar
set via `xcrun simctl status_bar <udid> override --time 9:41 --batteryState charged --batteryLevel 100`.
The Play sets reuse these captures. Panel 3 deliberately shows a non-sexual question so the
screenshots meet Apple's 4+ metadata rule (guideline 2.3.8).

## Rendering

From the app root:

```sh
node docs/app-store-assets/render-store-assets.js --format=vigor/iphone
node docs/app-store-assets/render-store-assets.js --format=vigor/iphone-6.3   # scaled from iphone/ templates
node docs/app-store-assets/render-store-assets.js --format=vigor/ipad-13
node docs/app-store-assets/render-store-assets.js --format=vigor/play-phone
node docs/app-store-assets/render-store-assets.js --format=vigor/play-tablet
node docs/app-store-assets/render-store-assets.js --format=vigor/play-feature
```

## Google Play alt text

| Screenshot | Alt text |
| --- | --- |
| Phone 1 | Vigor home screen showing a V-Number of 69 out of 100 with sexual, mental and physical category rings |
| Phone 2 | Daily tracking for sleep, stress, hydration and exercise, with weekly averages and recent V-Number check-ins |
| Phone 3 | Guided check-in question rating concentration and mental sharpness on a 0 to 10 scale |
| Phone 4 | Chart of V-Number trends over the last 12 months, with 53 assessments and a 23-point improvement |
| Tablet 1 | Vigor on tablet: a V-Number of 69 out of 100 with category rings and quick actions to log, track and view trends |
| Tablet 2 | Tablet tracking view with daily habit tiles, weekly averages, recent check-ins and a monthly calendar |
| Tablet 3 | Tablet check-in question rating mental energy and motivation on a 0 to 10 scale |
| Tablet 4 | Tablet chart of V-Number trends over 12 months, with 53 assessments and a 23-point improvement |
| Feature graphic | Vigor: know your V-Number. The app's home screen shows a V-Number of 69 out of 100 |
