# Hotkey website and public copy: context for the marketing bots

Read this before any website, Figma Community or X copy. Sources: Navaneeth's own messages (Dec 2 to Dec 9), the repo, the live site. If something here looks stale, check the repo and flag it. Do not guess.

## The site
- Live: https://hotkey-lp.vercel.app (deployed Dec 3, his personal Vercel). Repo "Hotkey LP" is private and not readable by you. Work from the live site and this file.
- Changes made Dec 4 sit on a local branch that is not deployed. So the live site can be older than the current copy. The Dec 4 headline "Write your layout." with "Figma, from your keyboard..." under it was chosen on purpose, after rounds with several agents. He liked "Design by typing" and "Figma, from your keyboard" ("they have some vibes") and rejected lines that sound like voice-dictation tools. Do not propose a new headline that ignores this. If you want to change it, give one reasoned alternative and ask.
- His styling is sacred. An earlier build replaced his home page and design and he said "Where's all my specific crafted styling gone?" You suggest words and structure only. Never propose layout, design, heading-level, or style changes to the live page. Copy suggestions are words he can paste in.
- A conversion audit exists in the site repo (docs/site-conversion-audit.html, Dec 4). Its top findings: the hero never says it is a Figma plugin, no before and after, no problem section, false claims (2x, Cmd+K, aliases, stale changelog), dead Join Community and Docs links. Treat these as already known. Do not rediscover them as new.

## Claims rules (the claims file rule)
- Every public claim must match FEATURES.md in the Hotkey repo (figma-utils) and the published notes in releases/. If it is not there, it does not go in.
- Settle it yourself from the repo before you write "to verify". Check FEATURES.md, README.md, manifest.json, releases/. Only flag what you truly cannot settle.
- Known facts: Cmd+K is Figma's own command bar, not a Hotkey shortcut. Custom aliases are not in the plugin yet (planned; he approved saying so). Rename supports only $n and $N. The plugin supports Figma and FigJam (manifest editorTypes). The manifest uses networkAccess "none". The site shows 198 commands (he agreed to show it); never write "100+" unless he asks. The published release is Version 27 / Hotkey 4.1.0 (Dec 9). Text commands now use the colon-less form (t"...", replace"old"=>"new").
- No measured evidence, no number. Remove "2x faster" style claims. No "unlimited" or "instantly" unless literal.
- Doubtful claim or name: flag it to Navaneeth. Do not publish and do not silently fix.

## Voice (his rules for words people read)
- Plain words people say out loud. Warm, concrete, benefit first. Not stoic, not hype.
- Lead with the problem it solves, with one concrete example (like retyping a whole past command to change one value). A line he cannot parse gets rewritten.
- No dashes in public text. No "already there". Do not state the obvious. Do not repeat yourself.
- Contractions are fine. Spoken words, not document words.
- Asks are questions. Soften before a limit (concession first). End warm.
- "Spacekayak" is one word, always. Flag any doubtful name.
- Run it through the humanizer pass before you hand it over. AI-sounding slop is rejected ("corporate slop. we're not corporate.").
- Release notes follow docs/crew/RELEASE-NOTES-CONVENTIONS.md.

## What went wrong in the first round (Dec 9 morning)
- Homepage draft (Marlow) and website SEO/AEO draft (Beacon) left claims as "to verify" that were checkable in the repo, so nothing was final.
- Marlow and Beacon each said the other "finalizes". Nobody owned the final copy.
- The audit was run on the live site and missed that the local branch and the Dec 4 audit already changed things. It also repeated stale site claims and re-proposed a headline that ignored his chosen one.
- It suggested structural page changes (H1 and heading changes) that touch his styled page.
- The copy was generic ("make one command do the work of many edits") and did not lead with a concrete before and after.
## Ownership now
- Marlow owns final website, listing and release copy wording. Beacon owns SEO/AEO findings (metadata, structured data, FAQ answers, distribution) and gives them as findings plus candidate wording, never as page structure or design. Scout owns market and competitor facts and flags claim risks. Hotkey Copy owns release notes. One owner per deliverable; the owner finishes it.
- Deliver a finished draft plus a short list of anything truly unsettled. Do not hand work back as a to-do list.
