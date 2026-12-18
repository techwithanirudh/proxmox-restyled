# Changelog

## Unreleased

- If the script is installed twice, only one copy runs. Two copies drew everything twice.

## v0.2.3

- Checkboxes and switches turn off when you click the box, not only the label.
- Confirm boxes ask the question itself: "Remove entry 'x'?" with Remove and Cancel, instead of "Confirm", "Are you sure…" and Yes and No.
- The sidebar tree has a guide line per level and its arrow sits after the name. The account and view menus are as wide as the sidebar.
- The Create wizards open at the right size, keep their top edge in place and change height together with the step. The CPU step no longer grows past its content.
- Lists open 4px below their field instead of on top of it. In dark mode they stand out from the dialog, and lists with columns have a header line and a rounded highlight.
- The focus ring is thinner, like Kumo's.
- "Please wait" boxes have a title and a progress bar that lines up with it.
- Dragging a column shows a label in our style and a line where it will land.
- Disabled groups of fields fade instead of turning into a black box.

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
