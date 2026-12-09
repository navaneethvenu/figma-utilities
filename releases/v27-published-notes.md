# Version 27 published notes (Hotkey 4.1.0)

Published to the Figma Community on 2026-12-09. Tag `v27` and `hotkey/4.1.0`, commit `44984ed`. Text below is exactly what was typed into the release notes box.

Version 27 (Hotkey 4.1.0 "Faster Command Box")

Run your last command again with one key. Open Hotkey, press Enter on the empty box, and it runs. Enter also closes the window, and Shift+Enter keeps it open for the next one.

Command box
- New: the empty box shows your last command as a hint, like "Enter to run: r10". Press Enter and it runs again.
- New: Enter runs a command and closes Hotkey. Shift+Enter runs it and keeps Hotkey open.
- Improved: history editing is steadier. Up and Down arrow keys recall past commands, and the word under the cursor stays highlighted.
- Improved: the box is ready to type the moment Hotkey opens, and it always opens with a command list.
- Improved: a command that does not exist now gets a clear error with commands to try, and close matches show up as "Did you mean" suggestions.

Search
- Improved: type a plain word like "second" and Hotkey finds commands whose examples use it.

Fixes
- Fixed: long history lists scroll properly.
- Fixed: wrapping layers in a frame or group keeps their grid cell and spans.
