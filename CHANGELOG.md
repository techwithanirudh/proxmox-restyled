# Changelog

## Unreleased

## v0.2.2

- The page appears in one go after a reload. Proxmox's own layout no longer flashes first and nothing jumps around.
- Logs keep everything in one row: dates and filters open from their buttons instead of pushing the log down. The service log window looks the same as the System log page.
- An empty log says why: still loading, nothing logged, nothing matches, or Proxmox didn't answer in time.
- Windows resize while you drag instead of showing a dashed outline, you can grab them by the corner, and they stop at a usable size.
- Changelogs sit in the same box as logs.
- Tables have one line under their headers instead of two, and no white bar next to the column menu.
- The close and reset buttons in windows line up with the content below them.
- A row you point at no longer looks like the selected one, and usage bars keep their track on both.
- The close button in dialogs shows its X again.
- "No" in confirm boxes sits at the same distance from the edge as "Cancel" in the other dialogs.
- The last row of a grouped table follows the rounded corner when you select it.
- Task statuses line up: running, finished and failed tasks all show a dot and their text on the same edge.
- Tooltips look like Kumo's and sit above what they describe. Error tooltips no longer print an icon over their text.
- The focus ring only shows while you move with the keyboard.
- Pool summaries, webhook targets and a few disk and file fields line up like every other page.

## v0.2.1

- New name and address: `proxmox-tweaks`. If you installed an earlier version, install it once more from the new page.
- Buttons no longer turn white after you close a dialog.
- The token secret, cluster join, encryption key and recovery key windows line up, show everything, and say Close.
- Column headers and table cells show where you are when you use the keyboard.

## v0.2.0

First tagged version.

- Restyles every page, table, dialog and menu in light and dark.
- Moves the second sidebar into tabs and the page buttons into one row.
- Redraws the summary pages and their charts.
