# DoraHacks submission: Gnome Tavern Hackathon

Submit at: https://dorahacks.io/hackathon/gnome-tavern (Submit Build). Deadline: 18 Dec 2026, 01:00 UTC (02:00 Madrid/Warsaw). Register on the hackathon page first.

## Profile

- **BUIDL name:** Journeyman
- **Logo:** `web/logo.png` (400×400). If it is missing, use a screenshot of the badge on the player page.
- **One-line vision (max ~150 characters):**
  Learn Gno by shipping it: deploy a realm, the chain grades your code with fresh cases every block, and you earn an on-chain guild rank.
- **Category / tags:** Developer Tools, Education, Gaming, Gno.land, Smart Contracts
- **Is this an AI agent?** No
- **Track:** Default Track
- **GitHub:** https://github.com/yayguru/journeyman
- **Project website / demo:** https://yayguru.github.io/journeyman/
- **Deployment link (Onyx testnet):** https://onyx.testnets.gno.land/r/g1gw5uq9a0j2l2z4hr0fsucs4phchygwnu5jzlxx/journeyman
- **Realm path:** `gno.land/r/g1gw5uq9a0j2l2z4hr0fsucs4phchygwnu5jzlxx/journeyman`
- **Package path:** `gno.land/p/g1gw5uq9a0j2l2z4hr0fsucs4phchygwnu5jzlxx/trialkit`
- **Deploy txs (onyx-1):** trialkit `OkjPpsnDh8stdrJP03hBHjssXWKGNhenqXuFKn1D46k=` (block 1526887) · journeyman `WmEFGa7QWSo3sgOUYmbCpiU7/dlfD7tnE8kup5hubq0=` (1526888) · firststeps `+VHJsGmsMORHAoE6BVIdRhudK7MxCgKi3RZctOzuEc4=` (1526889)
- **Live graded attempts:** PASS `nxpD+gl+3tPWUF/5SeXoDnG5JmLinT+9+Q1uzCAb29I=` · FAIL `i7yieN3cjlXXtDKNTHhUIgGLmQD3V2qDea+SPhsuWm8=` · counter `txtH5Ajfn4DVC/sDi+nPZ1uZsbkpPP677rKZ1a3lZuk=` and `VkrA2QvuO44P5+2KPqFvFZQwHDMgMH8QaGTMpR12NZQ=`
- **gnoweb pages:** https://onyx.testnets.gno.land/r/g1gw5uq9a0j2l2z4hr0fsucs4phchygwnu5jzlxx/journeyman:trial/counter · https://onyx.testnets.gno.land/r/g1gw5uq9a0j2l2z4hr0fsucs4phchygwnu5jzlxx/journeyman:player/g1gw5uq9a0j2l2z4hr0fsucs4phchygwnu5jzlxx
- **Demo video:** https://yayguru.github.io/journeyman/demo.mp4 (2:23, captions, no voice)
- **Social:** X @AnneChouj (optional)
- **Team:** solo (OPDE)

## Details (paste into the description field)

### What it is

Journeyman is a guild of coding trials that lives on Gno.land. You write a function, deploy it as a realm in your own namespace and hand it to the guild. Journeyman calls your function with test cases seeded by the block height, grades it inside the same transaction and writes the result on chain: a rank (Apprentice → Journeyman → Artisan → Master), an SVG badge, a place on the leaderboard and, when you fail, the exact case you got wrong. There is no off-chain grader and no upload form. The only way to pass is to deploy working Gno.

### Why it matters

New Gno builders learn fastest by deploying and being told exactly what broke. Journeyman makes the chain itself the test runner and teaches the things that make Gno different from Go: state that persists in a realm (trial 6), invariants in a state machine (trial 7), gas (trial 4) and runes vs bytes (trial 3). Every badge is a proof that an address deployed passing code, and other realms can check it with one call: `journeyman.HasSolved(addr, "ledger")`.

### How it works

- A learner realm calls `journeyman.SubmitGreet(cross(cur), Greet)`. Under Gno's interrealm rules the learner's function runs with the learner realm's storage, so a counter writes the learner's state, never the guild's.
- `gate()` accepts only deployed code in the signer's own `gno.land/r/<address>/` namespace; direct MsgCall and MsgRun submissions are refused.
- Cases come from a splitmix64 generator seeded by trial, realm path, block height and attempt number, so answers cannot be hard-coded.
- The reusable package `trialkit` holds the PRNG, case generators, checkers with first-failure reports, the trial catalog and the SVG badge renderer, so other projects can grade their own challenges.
- gnoweb pages: the guild hall (stats, trials, leaderboard, latest attempts), one page per trial (brief, starter realm, deploy commands, every solver with a link to their on-chain source) and one per player (badge, rank, last failure).
- The web app reads the realm over RPC, deploys your realm with Adena and then grades it with a second approval once it has settled on chain.

### What's in the repo

- `gno/p/trialkit`: graders and catalog, with unit tests
- `gno/r/journeyman`: the guild realm, with 5 filetests that play full learner flows (pass, fail, impostor namespace, direct user call, all seven trials including persistent state)
- `gno/r/firststeps`: a reference learner realm
- `web/`: a static client on GitHub Pages
- `scripts/test.sh`: offline tests with gno v1.8.0-rc.1 (the version Onyx runs); `scripts/deploy.sh`

### Built during the hackathon

All code was written for Gnome Tavern (Nov 30 – Dec 2026). It uses only Gno stdlibs, with no external packages.

### Next

Sponsored trials (GNOT bounties for the first N solvers), community trials accepted by a DAO of Masters, two-week seasons, and a mainnet launch so badges become portable proof of Gno skill.

## Pre-submit checklist (from the task rules)

- [ ] Clean clone: `git clone … && scripts/test.sh` passes
- [x] Realm renders on Onyx gnoweb (link above)
- [ ] Web demo loads the live board from Onyx
- [x] README has the live demo URL and the realm path
- [x] Demo video uploaded (under 3 minutes), link pasted
- [ ] Project name has no "Gno" prefix (Journeyman ✔)
