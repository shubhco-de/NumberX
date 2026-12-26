# NumberX for Mac

[**Download the Mac beta**](https://github.com/shubhco-de/NumberX/releases/download/v0.2.1/NumberX-Mac-v0.2.1.zip) · [Release notes and demo](https://github.com/shubhco-de/NumberX/releases/tag/v0.2.1) · [Report an issue](https://github.com/shubhco-de/NumberX/issues)

Create animated counts for prices, sales, conversions, subscribers and other stats. NumberX renders a silent QuickTime Animation movie with an alpha channel. Place it above your footage in Premiere Pro. Your original media stays unchanged.

**Overlay beta.** The panel targets Premiere Pro 25–27 on macOS with CEP 12. This is an unsigned developer build. It has automated coverage for rendering and a simulated Premiere bridge. Installation and editing inside a live Premiere session still need verification. Use a test project first. No After Effects or separate encoder is required to use the beta.

## Start with the sample

Extract the entire Mac ZIP. Import the MOV from the Sample folder into a 1080 × 1920, 30 fps test sequence. Put the movie on a video track above an image or a video. It should show ₹0 to ₹12,50,000 in two seconds and hold for 0.6 seconds. Keep its matching JSON file beside the MOV.

## Install the Premiere panel

1. Save your work and quit Premiere Pro. Extract the ZIP and double-click **Install NumberX.command** in Finder. The script checks the package files, backs up any previous NumberX installation and copies this panel to your account. It does not change system preferences or project files.
2. Reopen Premiere Pro. Choose **Window → Extensions → NumberX**. Drag the panel tab to dock it. The layout switches as you resize it.
3. If macOS blocks the installer or the panel is missing, use the offline option below. This beta is intended for systems that already permit unsigned CEP development panels. Keep your existing security settings in place.

The installation folder is `~/Library/Application Support/Adobe/CEP/extensions/com.numberx.premiere`. With Premiere closed, **Uninstall NumberX.command** moves the panel to `~/Library/Application Support/Adobe/CEP/NumberX Backups`. Project media stays in place. To restore an older build, quit Premiere, run the uninstaller, then copy the desired backup's **previous** folder to the installation path and rename it **com.numberx.premiere**.

## Create, align and edit

1. Save your project locally and open a sequence. Leave a clear, unlocked and visible video track above your footage. The panel reads the active frame size and frame rate. Click the ratio above the preview to see the sequence and output folder.
2. Choose a preset or set **From**, **To**, **Duration** and **End hold**. Replay with Space outside text fields. The dotted guide and checkerboard only affect the preview. Keep **Effects → Solid background** off for transparency.
3. Choose **Create counter** to place a separate overlay at the original playhead frame. Alternatively, select one video clip and choose **Align to clip** to place the overlay at that clip's start. The counter's delay, duration and hold must fit inside the clip. It stays on a separate track. Use **New draft** to switch from editing back to creation.
4. Select an existing NumberX overlay and click **Load selected**. Change its settings, then choose **Update selected**. A fresh MOV replaces the linked media for this one project item. The earlier MOV and JSON remain on disk. Updates require the original duration, a single use in the open project and an untrimmed clip at normal speed. For a shared, trimmed, retimed or longer version, make a new draft.
5. Use Premiere's **Effect Controls → Motion** and **Opacity** for standard clip transforms and keyframes. The number and style controls live in NumberX. A native number effect requires a future SDK build.

To render without adding a clip, choose **… → Export movie only**. NumberX creates a **NumberX Media** folder next to the saved project, or under Movies for an unsaved project. Keep each MOV and JSON together when archiving or transferring. The panel does not save the Premiere project automatically. If placement fails after rendering, check the NumberX bin and timeline first. The error dialog can reveal the saved MOV.

## Offline option

Open **NumberX-Offline.html** from the extracted Mac package in a recent desktop Chrome or Safari. Click **Output** to match your sequence size and frame rate. Click **Render MOV** and then **Save MOV** and **Save settings**. Keep the original filenames together. Import the MOV manually into Premiere. Select it and use **Load selected** once the Premiere panel is available. The offline page uses the same animation and movie code and has no network dependency. It holds the compressed result in memory with a 384 MiB output limit.

## Creative controls

- Switch between Smooth, Rolling, Slot machine, Flip, Digital, Bounce, Blur and Stagger. Choose from 20 starting presets, 58 styles, 31 easing options and a custom Bézier curve. Save presets and favourites locally when the host allows storage.
- Choose Indian, international, European, space, plain or custom grouping. For ₹12,50,000, enter 1250000, choose Indian formatting and add ₹. To show ₹1.53 Cr, enter 1.53 with two decimals and add the prefix and suffix. K, M, Lakh and Cr are labels and do not rescale the value.
- Use Text, Effects and Motion for local fonts, tracking, alignment, colours, gradients, stroke, shadow, glow, delay, hold, wiggle, simulated motion blur and transforms. Unavailable fonts fall back to a system family. Check long labels or large transforms for clipping.
- JavaScript number precision applies. Up to 15 integer digits and 10 displayed decimals are available, subject to approximately 15 significant digits of numerical precision. The panel supports square-pixel layouts up to 16,777,216 pixels, 8,192 per edge and 24,000 frames. High resolutions and effects use more disk and memory.

## Updates and distribution

**Upgrading from 0.2.0?** Install 0.2.1 manually once. The 0.2.0 preview has no update channel. Starting with 0.2.1 the panel checks this repository at most once per day on startup for signed updates. Open **… → Check for updates** to check immediately. Switch off **Automatic updates** to stop background checks. The offline HTML renderer is updated separately by downloading the Mac ZIP. It accepts only newer versions matching the repository and the embedded Ed25519 public key. It keeps the previous panel and loads updated code on restart. This signature covers the update payload. The installer has no Apple notarization or Adobe extension certificate.

## Source and testing

Development requires Node 22 or later, the listed development dependency, FFmpeg on PATH for decode tests and macOS command-line tools for the installer. In the source directory run `npm install`, `npm test`, then `npm run package`. The ZIP appears under dist. Use `node scripts/demo.js dist/NumberX-Motion.mp4` to render the silent motion reel. The sample and reel use system fonts on the build machine.

Run `bash tests/install.sh` after packaging to verify installation, replacement, tamper detection and uninstallation inside an isolated home folder. For a live smoke test, try the sample, create at a nonzero playhead, align to a selected clip, update that single overlay, then save and reopen the test project. Confirm the original footage, track timings, transparency and saved values. Test that a duplicate or occupied track is protected.

Maintainers sign a release with `NUMBERX_KEY=/absolute/private/path node scripts/release.js VERSION shubhco-de/NumberX`. Keep the maintainer private key outside the repository. Run the tests and package after signing. Publish the matching source and signed update manifest on main, then attach the Mac package to that version's release.
