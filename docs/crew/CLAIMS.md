# Claims rule

Public claims (release notes, landing page, store listing, posts) must match the feature record `FEATURES.md`.

- If a claim is not in `FEATURES.md`, it does not go public until `FEATURES.md` is updated in a PR with evidence (source commit, test, native smoke).
- If a feature changed, update `FEATURES.md` in the same PR as the change.
- Landing page work (repo "Hotkey LP") follows the same rule. Its engineer checks each claim against `FEATURES.md` before opening a PR.
- A doubtful claim, number or name is flagged to Heath and Navaneeth. It is not published and not silently fixed.
- Compare against the last published version before calling anything new.
