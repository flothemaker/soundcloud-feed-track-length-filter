# SoundCloud Duration Filter (Userscript)

Filter your personal SoundCloud Feed by **minimum track duration** (e.g., hide anything shorter than 3 minutes).

This userscript adds a small “Duration Filter” panel to SoundCloud and filters your feed items **before they render**, so you don’t get empty gaps or janky DOM hiding.

## Features

- Filters feed items by **minimum duration** (uses the `duration` field in the feed JSON; milliseconds).
- UI slider in the bottom-right corner (saved automatically in your browser).
- Range supports **0 → 120 minutes**.
- Works with infinite scrolling (filters newly loaded items too).
- No manual token handling: it runs inside your logged-in browser session.

## How it works (high level)

SoundCloud’s web app requests your feed as JSON (e.g., `api-v2.soundcloud.com/stream...`) and then renders it.

This script intercepts those responses in-page and removes items whose `track.duration` (or `playlist.duration` when present) is below your configured threshold, so the frontend never sees them.

## Installation

### Option A: Install from GitHub (recommended)
1. Install a userscript manager:
   - Tampermonkey (Chrome/Edge/Firefox) or Violentmonkey
2. In this repo, open the raw file:
   - `soundcloud-duration-filter.user.js`
3. Your userscript manager should prompt you to install → click **Install**.

### Option B: Copy/paste
1. Install Tampermonkey/Violentmonkey.
2. Create a new script.
3. Paste the contents of `soundcloud-duration-filter.user.js`.
4. Save.

## Usage

1. Go to your SoundCloud feed: https://soundcloud.com/feed
2. Look for the **Duration Filter** panel near the bottom-right (above the player bar).
3. Set your minimum duration with the slider (up to **120 minutes**).
4. Click **Apply & Reload**.

Your setting is stored locally in your browser.

### Where the setting is stored
- `localStorage` key: `sc_min_duration_sec`

If you ever want to reset it:
- Open DevTools → Console and run:
  ```js
  localStorage.removeItem('sc_min_duration_sec')
- Then reload the page.

## Notes / Limitations

- Items without a numeric duration (ads or other non-track activities) are kept by default to avoid breaking the feed.
- SoundCloud can change internal response formats at any time; if it stops working, open an issue with:

  - Browser + userscript manager
  - What exactly stopped working (UI missing vs filtering stopped)
  - A redacted snippet of one collection item (remove tokens / IDs)

## License

MIT License — you may use, modify, and distribute this script for any purpose (including commercial), as long as the license notice is included.

## Disclaimer

Not affiliated with SoundCloud. Use at your own risk and ensure your use complies with SoundCloud’s Terms of Service and applicable laws.