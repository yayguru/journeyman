# ⚒ Journeyman

**Learn Gno by shipping it. The chain grades your code.**

Journeyman is a guild of coding trials that lives on Gno.land. You write a function, deploy it as a realm in your own namespace, and hand it to the guild. Journeyman calls your function with test cases seeded by the block height, grades it inside the same transaction, and writes the result on chain: a rank (Apprentice → Journeyman → Artisan → Master), an SVG badge, a place on the leaderboard and, when you fail, the exact case you got wrong.

There is no off-chain grader and no upload form. The only way to pass a trial is to deploy working Gno.

| | |
|---|---|
| **Try it (web + Adena)** | https://yayguru.github.io/journeyman/ |
| **Guild hall (gnoweb)** | https://onyx.testnets.gno.land/r/g1gw5uq9a0j2l2z4hr0fsucs4phchygwnu5jzlxx/journeyman |
| **Realm** | `gno.land/r/g1gw5uq9a0j2l2z4hr0fsucs4phchygwnu5jzlxx/journeyman` |
| **Package** | `gno.land/p/g1gw5uq9a0j2l2z4hr0fsucs4phchygwnu5jzlxx/trialkit` |
| **Reference learner realm** | `gno.land/r/g1gw5uq9a0j2l2z4hr0fsucs4phchygwnu5jzlxx/firststeps` |
| **Network** | Onyx testnet, chain id `onyx-1`, RPC `https://rpc.onyx.testnets.gno.land:443` |

<!-- DEPLOY-STATUS -->
> **Status (30 Nov 2026):** code, tests and web app are done; the Onyx deployment goes out as soon as the deployer address `g1gw5uq9a0j2l2z4hr0fsucs4phchygwnu5jzlxx` has faucet GNOT. The same flow already runs end to end on a local gnodev node at v1.8.0-rc.1, the version Onyx runs.

## Why this exists

The fastest way to learn a smart-contract language is to deploy something and get told exactly what is wrong. Gno makes that unusually natural, because a realm can pass its own functions to another realm and the VM keeps each one's storage and identity apart. Journeyman turns that into a tutorial where the chain is the test runner:

- **It teaches what makes Gno Gno.** Trial 6 only passes if your counter state survives between transactions. Trial 7 is a tiny bank whose invariants the grader checks against a model. Trial 4 shows why gas matters. Trial 3 is about runes versus bytes.
- **Results are proofs.** A badge means the address deployed code that passed fresh, unpredictable cases. Other realms can trust it with one call: `journeyman.HasSolved(addr, "ledger")`.
- **Every solution is readable.** Solutions are deployed realms, so each trial page links the source of every solver's code on gnoweb.

## The trials

| # | Trial | You write | Teaches |
|---|---|---|---|
| 1 | Greet the patron | `func Greet(name string) string` | your first realm, strings |
| 2 | FizzBuzz at the bar | `func FizzBuzz(n int) string` | control flow, strconv |
| 3 | Read the rune backwards | `func Reverse(s string) string` | runes vs bytes |
| 4 | Count the prime kegs | `func Primes(n int) []int` | slices, loops, gas |
| 5 | Tally the tavern talk | `func Tally(text string) string` | maps, sorting without `sort.Slice` |
| 6 | Keep the tab | `func Inc() int` / `func Get() int` | realm state that persists |
| 7 | Run the house ledger | `func Transfer(from, to string, amount int) bool` / `func Balance(who string) int` | state machines, invariants |

Ranks: Apprentice (1 trial), Journeyman (3), Artisan (5), Master (all 7). The first address to pass each trial is marked 🥇 forever.

## Play in 3 minutes

### With the web app and Adena

1. Install [Adena](https://adena.app), switch it to Onyx (`onyx-1`) and get free testnet GNOT at [faucet.gno.land](https://faucet.gno.land).
2. Open https://yayguru.github.io/journeyman/, pick a trial, fix the starter code.
3. Click **Deploy & prove**. One transaction deploys your realm (`addpkg`) and calls its `Prove`. The verdict comes back in a few seconds.

### With gnokey

Every trial page in gnoweb (`…/journeyman:trial/greet`) shows a starter realm that compiles, deploys and fails on purpose. For trial 1:

```go
// mygreet/mygreet.gno
package mygreet

import "gno.land/r/g1gw5uq9a0j2l2z4hr0fsucs4phchygwnu5jzlxx/journeyman"

func Greet(name string) string {
	return "Hello, " + name + "!"
}

// Prove asks the guild to grade this realm.
func Prove(cur realm) string {
	return journeyman.SubmitGreet(cross(cur), Greet)
}
```

```toml
# mygreet/gnomod.toml
module = "gno.land/r/<your-address>/mygreet"
gno = "0.9"
```

```sh
gnokey maketx addpkg -pkgdir mygreet -pkgpath gno.land/r/<your-address>/mygreet \
  -gas-fee 1000000ugnot -gas-wanted 30000000 -broadcast \
  -chainid onyx-1 -remote https://rpc.onyx.testnets.gno.land:443 <your-key>

gnokey maketx call -pkgpath gno.land/r/<your-address>/mygreet -func Prove \
  -gas-fee 1000000ugnot -gas-wanted 40000000 -broadcast \
  -chainid onyx-1 -remote https://rpc.onyx.testnets.gno.land:443 <your-key>
# ("PASS greet (5/5 cases) · rank: Apprentice" string)
```

Deployed code cannot change, which is part of the lesson: to retry, fix the code and deploy to a new path (`mygreet2`). Every attempt is counted.

## How grading works

```
your realm                         journeyman realm                  trialkit (pure package)
-----------                        ----------------                  -----------------------
Prove(cur) ──cross──▶ SubmitGreet(cur, Greet)
                       gate(): caller must be deployed code (not MsgCall/MsgRun)
                               living under gno.land/r/<signer-address>/
                       seed = hash(trial, realm path, block height, attempt #)
                       ───────────────────────────────────────────▶ CheckGreet(Greet, seed)
                                                                     generates cases, calls
   Greet("Zoë") ◀───────────────────────────────────────────────────  your function, compares
                                                                     to the reference answer
                       ◀─────────────────────────────────────────── Report{passed, first failure}
                       record(): player, rank, first solver, recent log, event "Graded"
◀── "PASS greet (5/5 cases) · rank: Apprentice"
```

- **Your function runs as your realm.** Under Gno's interrealm rules, calling a function declared in your realm borrows your realm's storage, so trial 6's counter writes your state, never the guild's.
- **No hard-coding.** Cases come from a splitmix64 generator seeded per submission, so the inputs change every block and every attempt.
- **No impersonation.** Only realms in the signer's own `gno.land/r/<address>/` namespace are graded; direct `MsgCall` and `MsgRun` submissions are refused.
- **Panics are safe.** If your code panics, the transaction aborts and nothing is recorded.
- **Re-entrancy guard.** Your function cannot call back into a Submit function while it is being graded.

## Use it from your realm

```go
import "gno.land/r/g1gw5uq9a0j2l2z4hr0fsucs4phchygwnu5jzlxx/journeyman"

journeyman.RankOf(addr)              // "Visitor" | "Apprentice" | "Journeyman" | "Artisan" | "Master"
journeyman.HasSolved(addr, "ledger") // gate features for proven builders
journeyman.SolvedCount(addr)
journeyman.Stats()                   // players, attempts, passes
```

`gno.land/p/…/trialkit` is a reusable package: a deterministic PRNG, case generators, checkers with first-failure reports, the trial catalog and the SVG badge renderer. Import it to grade your own challenges, hiring tests or bounty tasks.

## gnoweb pages

| Path | Shows |
|---|---|
| `…/journeyman` | stats, how it works, trials with solver counts and first solvers, leaderboard, latest attempts |
| `…/journeyman:trial/<id>` | the brief, signature, a complete starter realm, deploy commands, every solver with a link to their source |
| `…/journeyman:player/<address>` | badge, rank, solved trials, attempts and the last failing case |
| `…/journeyman:recent` | the last 30 graded attempts |

## Repository layout

```
gno/p/trialkit/      reusable graders, PRNG, catalog, badge (+ unit tests)
gno/r/journeyman/    the guild realm: submit, record, render (+ 5 filetests that play full learner flows)
gno/r/firststeps/    a reference learner realm for trial 1
web/                 static web client (RPC reads, Adena deploys), served by GitHub Pages
scripts/test.sh      offline tests: builds gno v1.8.0-rc.1 (the version Onyx runs) and runs test + lint
scripts/deploy.sh    deploys the three packages with gnokey
```

## Run the tests

```sh
git clone https://github.com/yayguru/journeyman && cd journeyman
scripts/test.sh
```

Needs Go and git, nothing else: no keys, no chain. The script builds `gno` at `v1.8.0-rc.1` into `.tools/` (or uses `gno` from your PATH) and runs unit tests, filetests and `gno lint`. The filetests play complete learner flows: a passing submission, a failing one with its recorded failure, an impostor realm in someone else's namespace, a direct user call, and a learner who solves all seven trials, including the state that must persist between submissions.

To try everything locally against a real node:

```sh
gnodev local -add-account <your-address>=100000000000ugnot   # in an empty workspace
ENV_FILE=your.env REMOTE=127.0.0.1:26657 CHAINID=dev scripts/deploy.sh
# then open web/index.html?rpc=http://127.0.0.1:26657&chain=dev&web=http://127.0.0.1:8888
```

## Roadmap

- **Sponsored trials:** realms or teams attach GNOT to a trial; the first N solvers are paid by the realm.
- **Community trials:** anyone proposes a trial as a `trialkit` checker; a small DAO of Masters accepts it.
- **Seasons:** a new trial every two weeks with a seasonal board, so returning players have a reason to come back.
- **Mainnet launch** with the same paths, so badges become portable proof of Gno skill.

## License

MIT. Not affiliated with or endorsed by Gno.land; built for the Gnome Tavern hackathon.
