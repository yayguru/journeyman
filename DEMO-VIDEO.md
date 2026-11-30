> **Recorded:** https://yayguru.github.io/journeyman/demo.mp4 (2:23, 1280×720, captioned, no voice). Scripted with Playwright against the live site and gnoweb; the wallet steps use the site's `?preview=` states and are labelled as previews; the terminal segment replays a real gnokey run on onyx-1 (fizzbar, txs in the README).

# Demo video script (about 2:30)

Record the screen at 1080p with a voice-over. Keep it under 3 minutes. Have these tabs ready:
1. https://yayguru.github.io/journeyman/
2. https://onyx.testnets.gno.land/r/g1gw5uq9a0j2l2z4hr0fsucs4phchygwnu5jzlxx/journeyman
3. Adena unlocked on Onyx (`onyx-1`) with some faucet GNOT
4. A terminal in the repo (optional, for the tests shot)

| Time | Screen | Say |
|---|---|---|
| 0:00–0:15 | Web app hero | "This is Journeyman, a guild of coding trials on Gno.land. You learn Gno by shipping it, and the chain grades your code." |
| 0:15–0:35 | Scroll to "How it works" | "You write a function, deploy it as a realm in your own namespace, and hand it to the guild. Journeyman calls it with fresh test cases inside the transaction and records the result. There's no off-chain grader and no upload form." |
| 0:35–1:05 | Trial 1 selected, starter code in the editor. Connect Adena. Leave the bug in and click **Deploy & prove**, approve in Adena | "The starter compiles but is wrong on purpose. Let's deploy it as is. Adena deploys my realm, and once it has settled a second approval calls its Prove function." (Cut the ~20 s wait in editing.) |
| 1:05–1:20 | Red result box | "Fail, with the exact case it got wrong: the input, what the guild wanted and what my code returned. The failure is stored on chain on my profile." |
| 1:20–1:45 | Fix the line to `return "Hello, " + name + "!"`. The package name has bumped to greet2. Deploy & prove again | "Deployed code can't change, which is part of the lesson. I fix it and deploy to a new path. Pass, and I'm an Apprentice." |
| 1:45–2:05 | gnoweb tab: guild hall, then my player page with the badge, then trial 6's page | "Everything also lives in gnoweb: the leaderboard, the badge, and every solver's code, readable on chain. Trial 6 only passes if your state survives between transactions, and trial 7 is a little bank whose invariants are checked against a model." |
| 2:05–2:20 | README "Use it from your realm" | "Other realms can gate features with one call, HasSolved or RankOf, and the graders are a reusable package, trialkit, for anyone's own challenges." |
| 2:20–2:30 | Terminal running `scripts/test.sh` ending in "all tests passed" (or just the repo page) | "Tested with filetests that play full learner flows. Journeyman: learn Gno by shipping it." |

Upload to YouTube as Public or Unlisted with the title "Journeyman: learn Gno by shipping it (Gnome Tavern)" and paste the link into SUBMIT.md and DoraHacks.
