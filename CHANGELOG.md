# proxmox-restyled

## v0.5.0

### New

- Pages that take a moment to load now show a grey outline of what is coming instead of an empty screen. Tables keep their column headers and draw placeholder rows as wide as the real columns, the system log shows grey lines, and the first load shows the outline of the sidebar and tabs. Options, Hardware and Resources no longer show Proxmox's default values before the real ones arrive. When a list can't load, a card says why, where the list would be.

### Improved and fixed

- The bulk start, shut down and migrate dialogs show more guests, with the filters in two rows. The password field in Cluster join is no longer cut off, and the warning for forward firewall rules is one box. Folders in the sidebar read "Containers", "Virtual machines" and "Resource pools", and more empty pages say what to do first. The highlight in quick search is one clean shape, and the list sits just below the field.

## v0.4.1

### Improved and fixed

- Dragging the edge of a column shows one blue line at that edge instead of two black ones. Short numbers on a chart's axis are no longer cut off.
- Every status in the resource list has its dot, red for a zone that failed. Questions say "Shut down", and the titles for Active Directory and OpenID Connect keep their capitals. The script has an icon.
- Dialogs grow when a choice adds options. In the AMD SEV and Intel TDX dialogs the last options overlapped or were out of reach. The Add button for tag colors is no longer cut off, and the schedule simulator says what to do first.

## v0.4.0

### New

- Dialogs group their fields again: a line and a heading set off start and shutdown, sign-in, connection, contact details and advanced options, so it is clear what belongs together.

### Improved and fixed

- Cards on the manual's start page all have the same height.

## v0.3.0

### New

- The manual behind every Help button is a documentation site now: all chapters on the left, the page's sections on the right, copy buttons on commands, screenshots that open in place, and options you can scan.
- New name and address: Proxmox Restyled. Install it once more from the new page and delete the old script, which gets no more updates.

### Improved and fixed

- Package changelogs and terminal output use the same type and colors as everything else.
- The VM monitor is one console card with a prompt. Dates and the arrows of number fields stay readable under the pointer, and labels in the log's filter keep their distance from their fields.
- Dragging a row to another place shows a plain blue line where it will land.
- A table that is empty because of its filters says so.
- Tables of fields, such as webhook headers, DHCP ranges, ID maps, route maps and tag colors, have even spacing, fit their rows and take no space while empty. Toolbars in dialogs keep the dialog's side borders.
- Update history (Proxmox 9.3) is redesigned: what changed, when and with which command is said first, the tabs and their buttons share one row, and nothing is cut off.
- Notes written in Markdown look like Cloudflare's: headings, code, quotes and tables, in light and dark.
- If the script is installed twice, only one copy runs. Two copies drew everything twice.
- Tag colors are edited in a short list: the swatch sits in its field, every row has its own remove button, and fields are no longer cut off.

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
