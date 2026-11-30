// Journeyman web client. Static, no build step. Reads the realm over RPC
// (vm/qrender) and deploys learner realms through the Adena wallet.
const CFG = {
  addr: "g1gw5uq9a0j2l2z4hr0fsucs4phchygwnu5jzlxx",
  rpc: "https://rpc.onyx.testnets.gno.land:443",
  chainId: "onyx-1",
  chainName: "Onyx testnet",
  gnoweb: "https://onyx.testnets.gno.land",
};
// ?rpc=http://127.0.0.1:26657&chain=dev&web=http://127.0.0.1:8888 for local gnodev
const q = new URLSearchParams(location.search);
if (q.get("rpc")) CFG.rpc = q.get("rpc");
if (q.get("chain")) CFG.chainId = q.get("chain");
if (q.get("web")) CFG.gnoweb = q.get("web");
const REALM = `gno.land/r/${CFG.addr}/journeyman`;
const HALL = `${CFG.gnoweb}/r/${CFG.addr}/journeyman`;

// Mirrors gno/p/trialkit/catalog.gno so the workbench works before the realm
// is reachable. When the chain answers, its starter realm is used instead.
const TRIALS = [
  { id: "greet", title: "Greet the patron", skill: "strings, your first realm",
    brief: "Return `Hello, <name>!` for any name, including names like `Zoë` and `Ñuño`.",
    submit: "SubmitGreet", sig: "func Greet(name string) string",
    starter: "func Greet(name string) string {\n\treturn \"hello \" + name\n}" },
  { id: "fizzbuzz", title: "FizzBuzz at the bar", skill: "control flow, strconv",
    brief: "Multiples of 3 give `Fizz`, of 5 give `Buzz`, of both give `FizzBuzz`; any other n gives the number as text. Inputs go up to 100 000.",
    submit: "SubmitFizzBuzz", sig: "func FizzBuzz(n int) string",
    starter: "func FizzBuzz(n int) string {\n\treturn strconv.Itoa(n)\n}" },
  { id: "reverse", title: "Read the rune backwards", skill: "runes vs bytes",
    brief: "Reverse a string by characters, not bytes: `¡Hola, 世界!` becomes `!界世 ,aloH¡`.",
    submit: "SubmitReverse", sig: "func Reverse(s string) string",
    starter: "func Reverse(s string) string {\n\tb := []byte(s)\n\tfor i, j := 0, len(b)-1; i < j; i, j = i+1, j-1 {\n\t\tb[i], b[j] = b[j], b[i]\n\t}\n\treturn string(b)\n}" },
  { id: "primes", title: "Count the prime kegs", skill: "slices, loops, gas",
    brief: "Return every prime p with 2 ≤ p < n in ascending order (n up to 1 000). Every step costs gas, so a sieve beats trial division.",
    submit: "SubmitPrimes", sig: "func Primes(n int) []int",
    starter: "func Primes(n int) []int {\n\treturn []int{2, 3, 5, 7}\n}" },
  { id: "tally", title: "Tally the tavern talk", skill: "maps, sort",
    brief: "Split on whitespace, count words, return `word:count` pairs joined by commas: most frequent first, ties in alphabetical order. Empty text gives an empty string. Tip: Gno has no `sort.Slice`; use `sort.Sort` or a small insertion sort.",
    submit: "SubmitTally", sig: "func Tally(text string) string",
    starter: "func Tally(text string) string {\n\treturn text\n}" },
  { id: "counter", title: "Keep the tab", skill: "realm state that persists",
    brief: "Keep a counter in your realm. `Inc()` adds one and returns the new value; `Get()` returns it. The value must survive between transactions: the grader reads it, increments it a few times and checks it.",
    submit: "SubmitCounter", sig: "func Inc() int\nfunc Get() int",
    starter: "var tab int\n\nfunc Inc() int { return tab + 1 }\nfunc Get() int { return tab }" },
  { id: "ledger", title: "Run the house ledger", skill: "state machines, invariants",
    brief: "Every account the realm has never seen starts with 100 coins. `Transfer(from, to, amount)` moves coins and returns true only when amount > 0, from ≠ to and from can afford it; otherwise nothing changes and it returns false. `Balance(who)` returns the balance.",
    submit: "SubmitLedger", sig: "func Transfer(from, to string, amount int) bool\nfunc Balance(who string) int",
    starter: "var balances = map[string]int{}\n\nfunc Transfer(from, to string, amount int) bool {\n\tbalances[from] -= amount\n\tbalances[to] += amount\n\treturn true\n}\n\nfunc Balance(who string) int { return balances[who] }" },
];
const RANKS = [[1, "Apprentice"], [3, "Journeyman"], [5, "Artisan"], [7, "Master"]];
const RANK_AT = { 1: "Apprentice", 3: "Journeyman", 5: "Artisan", 7: "Master" };

const $ = (id) => document.getElementById(id);
const h = (s) => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const inline = (s) => h(s).replace(/`([^`]+)`/g, "<code>$1</code>");
const short = (a) => a && a.length > 14 ? a.slice(0, 8) + "…" + a.slice(-4) : a;
let account = null;
let current = TRIALS[0];
let starter = "";

function b64(s) { return btoa(String.fromCharCode(...new TextEncoder().encode(s))); }
function unb64(s) { return new TextDecoder().decode(Uint8Array.from(atob(s), c => c.charCodeAt(0))); }

async function render(path) {
  const body = { jsonrpc: "2.0", id: 1, method: "abci_query",
    params: { path: "vm/qrender", data: b64(`${REALM}:${path}`) } };
  const r = await fetch(CFG.rpc, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw Object.assign(new Error("RPC answered " + r.status), { kind: "network" });
  const j = await r.json();
  const resp = j.result && j.result.response;
  if (!resp || resp.Error || !resp.ResponseBase || !resp.ResponseBase.Data) {
    const log = (resp && (resp.Log || (resp.ResponseBase && resp.ResponseBase.Log))) || "";
    throw Object.assign(new Error(log || "render failed"), { kind: "realm" });
  }
  return unb64(resp.ResponseBase.Data);
}

/* ---------- markdown helpers for the realm's own render output ---------- */
function section(text, title) {
  const i = text.indexOf(`## ${title}`);
  if (i < 0) return "";
  const rest = text.slice(i + title.length + 3);
  const j = rest.indexOf("\n## ");
  return j < 0 ? rest : rest.slice(0, j);
}
function tableRows(md) {
  const lines = md.split("\n").filter(l => l.trim().startsWith("|"));
  return lines.slice(2).map(l => l.trim().replace(/^\||\|$/g, "").split("|").map(c => c.trim()));
}
function link(cell) {
  const m = cell.match(/\[([^\]]+)\]\(([^)]+)\)/);
  if (!m) return { text: cell, href: "" };
  return { text: m[1], href: m[2].startsWith("/") ? CFG.gnoweb + m[2] : m[2] };
}

/* ---------- Go highlighter (small, enough for trial-sized realms) ---------- */
const KW = new Set("break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var".split(" "));
const TY = new Set("bool byte complex64 complex128 error float32 float64 int int8 int16 int32 int64 rune string uint uint8 uint16 uint32 uint64 uintptr any realm address".split(" "));
const BI = new Set("append cap close copy delete len make new panic print println recover cross true false nil iota".split(" "));
const TOKEN = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\\n])*"?|`[^`]*`?|'(?:\\.|[^'\\\n])*'?)|(\b\d[\d_]*(?:\.\d+)?\b)|([A-Za-z_]\w*)(?=\s*\()|([A-Za-z_]\w*)/g;
function highlight(src) {
  let out = "", last = 0;
  src.replace(TOKEN, (m, com, str, num, fn, id, off) => {
    out += h(src.slice(last, off));
    last = off + m.length;
    let cls = "";
    if (com) cls = "c"; else if (str) cls = "s"; else if (num) cls = "n";
    else {
      const w = fn || id;
      if (KW.has(w)) cls = "k"; else if (TY.has(w)) cls = "t"; else if (BI.has(w)) cls = "b"; else if (fn) cls = "f";
    }
    out += cls ? `<span class="${cls}">${h(m)}</span>` : h(m);
    return m;
  });
  return out + h(src.slice(last)) + "\n";
}
function paint() {
  const v = $("code").value;
  $("hl").firstChild.innerHTML = highlight(v);
  const n = v.split("\n").length;
  $("gutter").textContent = Array.from({ length: n }, (_, i) => i + 1).join("\n");
}
function syncScroll() {
  const t = $("code");
  $("hl").scrollTop = $("gutter").scrollTop = t.scrollTop;
  $("hl").scrollLeft = t.scrollLeft;
}

/* ---------- trials ---------- */
function starterRealm(t) {
  let imports = `import "${REALM}"`;
  if (t.starter.includes("strconv.")) imports = `import (\n\t"strconv"\n\n\t"${REALM}"\n)`;
  let call;
  if (t.id === "counter") call = "journeyman.SubmitCounter(cross(cur), Inc, Get)";
  else if (t.id === "ledger") call = "journeyman.SubmitLedger(cross(cur), Transfer, Balance)";
  else call = `journeyman.${t.submit}(cross(cur), ${t.sig.split("(")[0].replace("func ", "")})`;
  return `package mytrial\n\n${imports}\n\n${t.starter}\n\n// Prove asks the guild to grade this realm. Call it after deploying.\nfunc Prove(cur realm) string {\n\treturn ${call}\n}\n`;
}
function buildTrialUI() {
  const list = $("trialList"), ladder = $("ladder");
  TRIALS.forEach((t, i) => {
    const n = String(i + 1).padStart(2, "0");
    const lab = document.createElement("label");
    lab.className = "trial";
    lab.innerHTML = `<input type="radio" name="trial" value="${t.id}"${i ? "" : " checked"}><span class="tn">${n}</span><span class="tt">${h(t.title)}<small>${h(t.skill)}</small></span>`;
    list.appendChild(lab);
    const li = document.createElement("li");
    const rank = RANK_AT[i + 1];
    li.innerHTML = `<a href="#bench" data-trial="${t.id}"><span class="tn">${n}</span><span class="tt">${h(t.title)}</span><span class="tk">${h(t.skill)}</span></a>` +
      (rank ? `<span class="rank-mark" data-rank="${rank}">${rank}</span>` : "");
    if (rank) li.className = "ranked";
    ladder.appendChild(li);
  });
  list.addEventListener("change", e => { if (e.target.name === "trial") loadTrial(e.target.value); });
  ladder.addEventListener("click", e => {
    const a = e.target.closest("a[data-trial]");
    if (!a) return;
    const r = list.querySelector(`input[value="${a.dataset.trial}"]`);
    r.checked = true; loadTrial(a.dataset.trial);
  });
}
function showBrief(t) {
  const n = TRIALS.indexOf(t) + 1;
  $("brief").innerHTML = `<p class="eyebrow">Trial ${n} of 7 · teaches ${h(t.skill)}</p><h3>${h(t.title)}</h3><p>${inline(t.brief)}</p>` +
    `<pre class="sig"><code>${highlight(t.sig).trim()}</code></pre>`;
}
async function loadTrial(id) {
  current = TRIALS.find(t => t.id === id) || TRIALS[0];
  $("pkgname").value = current.id + "1";
  showBrief(current);
  starter = starterRealm(current);
  setCode();
  try {
    const page = await render("trial/" + id);
    const code = section(page, "Starter realm").match(/```go\n([\s\S]*?)```/);
    if (code && current.id === id && $("code").dataset.dirty !== "1") { starter = code[1]; setCode(); }
  } catch (_) { /* the bundled catalog already filled the editor */ }
}
function setCode() {
  $("code").value = starter.replace(/^package \w+/, "package " + pkgName());
  $("code").dataset.dirty = "0";
  paint(); updateCli();
}
function pkgName() { return ($("pkgname").value || "mytrial").toLowerCase().replace(/[^a-z0-9_]/g, ""); }
function pkgPath(addr) { return `gno.land/r/${addr || "<your-address>"}/${pkgName()}`; }
function gnomod(addr) { return `module = "${pkgPath(addr)}"\ngno = "0.9"\n`; }
function updateCli() {
  const a = account && account.address;
  $("pathPrefix").textContent = `gno.land/r/${a ? short(a) : "<you>"}/`;
  const r = CFG.rpc.replace(/^https?:\/\//, "").includes(":") ? CFG.rpc : CFG.rpc + ":443";
  $("cli").textContent =
`# mytrial/gnomod.toml
${gnomod(a)}
gnokey maketx addpkg -pkgdir mytrial -pkgpath ${pkgPath(a)} \\
  -gas-fee 1000000ugnot -gas-wanted 30000000 -broadcast \\
  -chainid ${CFG.chainId} -remote ${r} <your-key>

# wait ~20 s after addpkg, then:
gnokey maketx call -pkgpath ${pkgPath(a)} -func Prove \\
  -gas-fee 1000000ugnot -gas-wanted 40000000 -simulate skip -broadcast \\
  -chainid ${CFG.chainId} -remote ${r} <your-key>`;
}

/* ---------- register (leaderboard + attempts) ---------- */
function notches(n, of = 7) {
  let s = `<span class="notches" role="img" aria-label="${n} of ${of} trials">`;
  for (let i = 0; i < of; i++) s += `<i${i < n ? ' class="on"' : ""}></i>`;
  return s + "</span>";
}
function ledgerTable(caption, head, rows) {
  return `<table><caption class="sr">${h(caption)}</caption><thead><tr>${head.map(c => `<th scope="col">${c}</th>`).join("")}</tr></thead><tbody>` +
    rows.map(r => `<tr>${r.map((c, i) => i === 1 ? `<th scope="row" data-label="${head[i]}">${c}</th>` : `<td data-label="${head[i]}">${c}</td>`).join("")}</tr>`).join("") +
    "</tbody></table>";
}
function boardHTML(rows) {
  return ledgerTable("Leaderboard", ["#", "Player", "Rank", "Solved", "Attempts"], rows.map(r => {
    const p = link(r[1]); const solved = parseInt(r[3], 10) || 0;
    return [`<span class="num">${h(r[0])}</span>`, p.href ? `<a href="${h(p.href)}" rel="noopener">${h(p.text)}</a>` : h(p.text),
      `<span class="rank" data-rank="${h(r[2])}">${h(r[2])}</span>`, `${notches(solved)}<span class="num">${h(r[3])}</span>`, `<span class="num">${h(r[4])}</span>`];
  }));
}
function recentHTML(rows) {
  return ledgerTable("Latest attempts", ["#", "Player", "Trial", "Block", "Result"], rows.map(r => {
    const p = link(r[2]); const pass = /pass/i.test(r[4]);
    return [`<span class="num">${h(r[0])}</span>`, p.href ? `<a href="${h(p.href)}" rel="noopener">${h(p.text)}</a>` : h(p.text),
      h(r[3]), `<span class="num">${h(r[1])}</span>`, `<span class="mark ${pass ? "pass" : "fail"}">${pass ? "Pass" : "Fail"}</span>`];
  }));
}
function emptyLedger(title, body, extra = "") {
  return `<div class="blank"><p class="blank-title">${title}</p><p>${body}</p>${extra}</div>`;
}
const LOADING = `<div class="blank loading"><p class="blank-title"><progress aria-label="Loading the register"></progress> Reading the register…</p><p>Asking ${h(CFG.chainId)} for the guild's latest page.</p></div>`;
function setStatus(state, text) {
  document.querySelector("#stats .dot").dataset.state = state;
  $("statsText").innerHTML = text;
}
function specimen() {
  // ?preview=board: clearly labelled sample rows, for reviewing the table design only.
  const P = (a) => `[${short(a)}](/r/${CFG.addr}/journeyman:player/${a})`;
  const A = ["g1x7a5t0d4c2u9hqn8w3e6k0r5mz2v4sxyq9", "g1qp3dz7m0e2r8kt5wn6c9a1h4fj0lsv3ab2c", "g1m4tz8y2hd6qe0xg5k3r7w1c9un2pfjr8kq0", "g1d9w2r7s0e5vj3cb6qx4lk8ny1mtfha6ze7"];
  return {
    board: [["1", P(A[0]), "Master", "7/7", "11"], ["2", P(A[1]), "Artisan", "5/7", "9"], ["3", P(A[2]), "Journeyman", "3/7", "6"], ["4", P(A[3]), "Apprentice", "1/7", "4"]],
    recent: [["31", "48210", P(A[0]), "ledger", "✅ pass"], ["30", "48197", P(A[2]), "reverse", "❌ fail"], ["29", "48163", P(A[1]), "tally", "✅ pass"], ["28", "48120", P(A[3]), "greet", "✅ pass"]],
  };
}
async function loadHall() {
  $("board").innerHTML = $("recent").innerHTML = LOADING;
  if (q.get("preview") === "board") {
    const s = specimen();
    setStatus("live", "<b>Specimen rows</b> · preview of the register design, not chain data");
    $("board").innerHTML = boardHTML(s.board); $("recent").innerHTML = recentHTML(s.recent);
    return;
  }
  try {
    const home = await render("");
    const m = home.match(/\| (\d+) \| (\d+) \| (\d+) \|/);
    setStatus("live", m ? `Live on ${CFG.chainId} · <b>${m[1]}</b> ${m[1] === "1" ? "player" : "players"} · <b>${m[2]}</b> ${m[2] === "1" ? "attempt" : "attempts"} · <b>${m[3]}</b> ${m[3] === "1" ? "pass" : "passes"}` : `Live on ${CFG.chainId}`);
    const bRows = tableRows(section(home, "Leaderboard"));
    const rRows = tableRows(section(home, "Latest attempts"));
    const sparse = bRows.length && bRows.length < 5
      ? `<p class="ledger-foot"><span>${bRows.length === 1 ? "One name" : bRows.length + " names"} in the register so far.</span> Pass any trial and yours is written next. <a class="textlink" href="#bench">Take a trial</a></p>` : "";
    $("board").innerHTML = bRows.length ? boardHTML(bRows) + sparse : emptyLedger("No names in the register yet.", "The first address to pass a trial is written here, and marked first for that trial forever.", `<a class="textlink" href="#bench">Take the first trial</a>`);
    $("recent").innerHTML = rRows.length ? recentHTML(rRows) : emptyLedger("No attempts yet.", "Every graded deploy lands here with its block height, pass or fail.");
  } catch (e) {
    const retry = `<button type="button" class="ghostbtn" data-retry>Try again</button>`;
    if (e.kind === "realm") {
      setStatus("waiting", `The guild hall opens on ${CFG.chainId} soon · the workbench already works with gnokey or a local node`);
      $("board").innerHTML = emptyLedger("The register opens with the guild hall.", `The Journeyman realm isn't live on ${h(CFG.chainId)} yet. When it is, the leaderboard fills from the chain, and the first name written in could be yours.`, retry);
      $("recent").innerHTML = emptyLedger("Nothing graded on this network yet.", "Attempts appear here block by block once the realm is deployed.");
    } else {
      setStatus("down", `Couldn't reach the ${CFG.chainId} RPC right now`);
      $("board").innerHTML = emptyLedger("The testnet didn't answer.", "The RPC node may be busy. Your code in the workbench is safe; the register will load when the node is back.", retry);
      $("recent").innerHTML = emptyLedger("Waiting on the node.", "Latest attempts load from the same RPC.");
    }
  }
}

/* ---------- wallet ---------- */
const W = {
  idle: () => ({ text: `<p>Connect Adena to deploy your realm and call its <code>Prove</code> on <b>${h(CFG.chainId)}</b>. You'll approve two transactions about 20 seconds apart.</p>`, act: ["Connect Adena", connect] }),
  checking: () => ({ text: `<p><progress aria-label="Connecting"></progress> Asking Adena for an account…</p>` }),
  missing: () => ({ tone: "warn", title: "Adena isn't installed", text: `<p>Journeyman deploys through the Adena wallet. Install it, switch to ${h(CFG.chainName)} and grab free GNOT from the faucet, or use the gnokey commands below.</p>`, link: ["Get Adena ↗", "https://adena.app"], act: ["I've installed it", connect] }),
  rejected: () => ({ tone: "warn", title: "Connection declined", text: "<p>Adena didn't share an account. Nothing was sent.</p>", act: ["Try again", connect] }),
  unadded: () => ({ tone: "warn", title: `Adena doesn't know ${h(CFG.chainId)} yet`, text: `<p>Add the ${h(CFG.chainName)} network to Adena, then switch to it.</p>`, act: [`Add ${CFG.chainId} to Adena`, addNetwork] }),
  wrong: (got) => ({ tone: "warn", title: "Wrong network", text: `<p>Adena is on <code>${h(got || "another network")}</code>. Journeyman grades on <code>${h(CFG.chainId)}</code>.</p>`, act: [`Switch to ${CFG.chainId}`, connect] }),
  error: (msg) => ({ tone: "bad", title: "Adena returned an error", text: `<p>${h(msg)}</p>`, act: ["Try again", connect] }),
  ready: () => ({ tone: "ok", text: `<dl class="acct"><dt>Account</dt><dd><code title="${h(account.address)}">${h(short(account.address))}</code></dd><dt>Network</dt><dd><code>${h(account.chainId || CFG.chainId)}</code></dd><dt>Deploys to</dt><dd><code>${h(pkgPath(short(account.address)))}</code></dd></dl>` }),
};
function wallet(state, arg) {
  const s = W[state](arg);
  const body = $("walletBody");
  $("wallet").dataset.state = state;
  body.innerHTML = (s.title ? `<p class="w-title" data-tone="${s.tone || ""}">${s.title}</p>` : "") + s.text +
    ((s.act || s.link) ? `<p class="w-actions">${s.link ? `<a class="btn" href="${s.link[1]}" rel="noopener">${s.link[0]}</a>` : ""}${s.act ? `<button type="button" class="${s.link ? "ghostbtn" : "btn"}" data-act>${h(s.act[0])}</button>` : ""}</p>` : "");
  if (s.act) body.querySelector("[data-act]").addEventListener("click", s.act[1]);
  $("deploy").disabled = state !== "ready";
  $("deploy").hidden = state !== "ready";
  $("prove").hidden = state !== "ready" || !lastDeployed;
}
const failed = (r) => r && r.status && r.status !== "success";
async function connect() {
  if (!window.adena) { wallet("missing"); return; }
  wallet("checking");
  try {
    const est = await window.adena.AddEstablish("Journeyman");
    if (failed(est) && est.type !== "ALREADY_CONNECTED") {
      if (/REJECT/i.test(est.type || "")) return wallet("rejected");
      throw new Error(est.message || est.type || "could not connect");
    }
    const sw = await window.adena.SwitchNetwork(CFG.chainId);
    if (failed(sw) && sw.type === "UNADDED_NETWORK") return wallet("unadded");
    const acc = await window.adena.GetAccount();
    if (!acc || !acc.data || !acc.data.address) throw new Error((acc && acc.message) || "Adena returned no account");
    if (acc.data.chainId && acc.data.chainId !== CFG.chainId) return wallet("wrong", acc.data.chainId);
    account = acc.data;
    wallet("ready"); updateCli();
  } catch (e) { wallet("error", e.message || String(e)); }
}
async function addNetwork() {
  wallet("checking");
  try {
    const r = await window.adena.AddNetwork({ chainId: CFG.chainId, chainName: CFG.chainName, rpcUrl: CFG.rpc });
    if (failed(r) && !/ALREADY|REDUNDANT/i.test(r.type || "")) {
      if (/REJECT/i.test(r.type || "")) return wallet("rejected");
      throw new Error(r.message || r.type);
    }
    connect();
  } catch (e) { wallet("error", e.message || String(e)); }
}

/* ---------- verdict ---------- */
function parseVerdict(v) {
  const m = v.match(/(PASS|FAIL) (\w+) \((\d+)\/(\d+) cases\)(.*)/);
  if (!m) return null;
  const out = { pass: m[1] === "PASS", trial: m[2], passed: +m[3], cases: +m[4], rest: m[5] };
  const f = out.rest.match(/^: input (.*), want (.*), got (.*)$/s);
  if (f) Object.assign(out, { input: f[1], want: f[2], got: f[3] });
  const r = out.rest.match(/rank: (\w+)/); if (r) out.rank = r[1];
  out.first = /first in the guild/.test(out.rest);
  return out;
}
function verdictHTML(p, extra) {
  const bar = Array.from({ length: p.cases }, (_, i) => `<i class="${i < p.passed ? "on" : (i === p.passed && !p.pass ? "x" : "")}"></i>`).join("");
  let html = `<div class="stamp ${p.pass ? "pass" : "fail"}"><span>${p.pass ? "Pass" : "Fail"}</span></div>` +
    `<p class="v-line"><b>${h(p.trial)}</b> · ${p.passed}/${p.cases} cases</p><span class="cases" role="img" aria-label="${p.passed} of ${p.cases} cases passed">${bar}</span>`;
  if (p.pass) {
    html += `<p class="v-rank">${p.rank ? `Rank now <span class="rank" data-rank="${h(p.rank)}">${h(p.rank)}</span>` : ""}${p.first ? `<span class="first">First in the guild to pass it</span>` : ""}</p>`;
  } else if (p.input !== undefined) {
    html += `<dl class="diff"><dt>Input</dt><dd><code>${h(p.input)}</code></dd><dt>Wanted</dt><dd><code>${h(p.want)}</code></dd><dt>Got</dt><dd class="got"><code>${h(p.got)}</code></dd></dl>`;
  }
  return html + (extra || "");
}
function showVerdict(html, tone) {
  const el = $("result");
  el.hidden = false; el.dataset.tone = tone || "";
  el.innerHTML = html;
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
async function pkgLive(path) {
  const body = { jsonrpc: "2.0", id: 1, method: "abci_query", params: { path: "vm/qfile", data: b64(path) } };
  try {
    const r = await fetch(CFG.rpc, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json();
    const resp = j.result && j.result.response;
    return !!(resp && !resp.Error && resp.ResponseBase && resp.ResponseBase.Data);
  } catch (_) { return false; }
}

// Progress for the two-transaction flow: deploy, settle (countdown), prove.
function stepsHTML(stage, opts = {}) {
  const st = (i) => i < stage ? "done" : i === stage ? "now" : "todo";
  const timer = opts.timer || "";
  return `<ol class="flow">
    <li data-s="${st(0)}"><b>Deploy</b><span>${opts.deploy || "Approve the <code>addpkg</code> in Adena"}</span></li>
    <li data-s="${st(1)}"><b>Settle</b><span>${stage === 1 ? timer : "Onyx needs a few blocks before a new realm can be called"}</span></li>
    <li data-s="${st(2)}"><b>Prove</b><span>${stage === 2 ? "Approve the <code>Prove</code> call in Adena" : "The guild grades it in that transaction"}</span></li>
  </ol>`;
}
function countdownHTML(left, total, label) {
  const pct = Math.max(0, Math.min(100, (left / total) * 100));
  const ss = String(Math.max(0, Math.ceil(left))).padStart(2, "0");
  return `<span class="timer" role="timer" aria-label="${h(label)}: ${ss} seconds left"><span class="clock">0:${ss}</span><span class="meter"><i style="inline-size:${pct}%"></i></span><span class="tlabel">${h(label)}</span></span>`;
}
let lastDeployed = "";
async function deploy() {
  if (!account) return;
  const name = pkgName();
  const code = $("code").value.replace(/^package \w+/, "package " + name);
  const path = pkgPath(account.address);
  $("deploy").disabled = true; $("prove").disabled = true;
  const head = `<p class="v-line">Deploying <code>${h(path)}</code></p>`;
  try {
    showVerdict(head + stepsHTML(0), "busy");
    const res = await window.adena.DoContract({
      messages: [{ type: "/vm.m_addpkg", value: { creator: account.address, deposit: "",
        package: { name, path, files: [{ name: name + ".gno", body: code }, { name: "gnomod.toml", body: gnomod(account.address) }] } } }],
      gasFee: 2000000, gasWanted: 40000000, memo: "journeyman deploy",
    });
    if (res.status !== "success") throw new Error(res.message || JSON.stringify(res));
    const dep = `Deployed · tx <code title="${h(res.data && res.data.hash || "")}">${h(short(res.data && res.data.hash || "") || "sent")}</code>`;
    // Phase A: wait until the package is queryable (up to ~60 s); Phase B: a fixed 15 s settle.
    const TOTAL = 20, start = Date.now();
    let live = false;
    const tick = (label, left, total) => showVerdict(head + stepsHTML(1, { deploy: dep, timer: countdownHTML(left, total, label) }), "busy");
    for (let i = 0; i < 20 && !live; i++) {
      const el = (Date.now() - start) / 1000;
      tick("Waiting for the block to include your realm", Math.max(TOTAL - el, 1), TOTAL);
      live = await pkgLive(path);
      if (!live) await sleep(3000);
    }
    const settleStart = Date.now(), SETTLE = 15;
    while ((Date.now() - settleStart) / 1000 < SETTLE) {
      tick("Letting the realm settle before grading", SETTLE - (Date.now() - settleStart) / 1000, SETTLE);
      await sleep(500);
    }
    lastDeployed = path;
    showProveAgain();
    await prove(dep);
  } catch (e) {
    showVerdict(`<div class="stamp void"><span>Void</span></div><p class="v-line">The deploy didn't go through.</p><p class="v-note">${h(e.message || e)}</p><p class="v-note">If your code didn't compile, nothing was recorded and no attempt was counted. Fix it and deploy again.</p>`, "bad");
  } finally { $("deploy").disabled = false; $("prove").disabled = !lastDeployed; }
}
function showProveAgain() {
  const b = $("prove");
  b.hidden = !lastDeployed;
  b.disabled = !lastDeployed;
  $("proveTarget").textContent = lastDeployed ? lastDeployed.split("/").pop() : "";
}
async function prove(dep) {
  if (!account || !lastDeployed) return;
  const path = lastDeployed;
  $("prove").disabled = true;
  try {
    showVerdict(`<p class="v-line">Grading <code>${h(path)}</code></p>` + stepsHTML(2, { deploy: typeof dep === "string" ? dep : "Deployed earlier" }), "busy");
    const res = await window.adena.DoContract({
      messages: [{ type: "/vm.m_call", value: { caller: account.address, send: "", pkg_path: path, func: "Prove", args: [] } }],
      gasFee: 2000000, gasWanted: 50000000, memo: "journeyman prove",
    });
    if (res.status !== "success") throw new Error(res.message || JSON.stringify(res));
    let verdict = "";
    try {
      const data = res.data && res.data.deliverTx && res.data.deliverTx.ResponseBase && res.data.deliverTx.ResponseBase.Data;
      if (data) verdict = unb64(data).trim();
    } catch (_) { /* fall back to the player page */ }
    if (!/PASS|FAIL/.test(verdict)) {
      try { const page = await render("player/" + account.address); const fail = page.match(/> Last failure: (.*)/); if (fail) verdict = fail[1]; } catch (_) { /* keep what we have */ }
    }
    finish(parseVerdict(verdict), verdict, res.data && res.data.hash, path.split("/").pop());
    loadHall();
  } catch (e) {
    const msg = e.message || String(e);
    const settling = /unexpected node|not found|not available/.test(msg);
    showVerdict(`<div class="stamp void"><span>${settling ? "Wait" : "Void"}</span></div><p class="v-line">${settling ? "The realm is still settling on chain." : "Grading didn't go through."}</p><p class="v-note">${h(msg)}</p><p class="v-note">${settling ? "Give it about 20 seconds, then press <b>Prove again</b>. Your deploy is safe." : "If your code panicked, nothing was recorded."}</p>`, "bad");
  } finally { $("prove").disabled = false; }
}
function finish(p, raw, hash, name) {
  const next = bump(name);
  const profile = `${HALL}:player/${account ? account.address : ""}`;
  const extra = `<dl class="receipt">${hash ? `<dt>Tx</dt><dd><code title="${h(hash)}">${h(short(hash))}</code></dd>` : ""}<dt>Profile</dt><dd><a href="${h(profile)}" rel="noopener">Your badge on gnoweb ↗</a></dd></dl>` +
    `<p class="v-note">Deployed code can't change. ${p && p.pass ? "Next trial, or" : "Fix it and"} deploy again under <code>${h(next)}</code>. <b>Prove again</b> re-grades <code>${h(name)}</code> with fresh cases (handy for the counter trial).</p>`;
  $("pkgname").value = next; updateCli(); if (account) wallet("ready");
  $("code").value = $("code").value.replace(/^package \w+/, "package " + pkgName()); paint();
  if (p) showVerdict(verdictHTML(p, extra), p.pass ? "ok" : "bad");
  else showVerdict(`<p class="v-line">Graded.</p><p class="v-note">${h(raw || "")}</p>${extra}`, "");
}
function bump(n) { const m = n.match(/^(.*?)(\d+)$/); return m ? m[1] + (parseInt(m[2], 10) + 1) : n + "2"; }

/* ---------- previews of states, for design review (?preview=…) ---------- */
function preview(kind) {
  const t = current.id;
  if (kind === "pass") { account = { address: "g1x7a5t0d4c2u9hqn8w3e6k0r5mz2v4sxyq9", chainId: CFG.chainId }; wallet("ready"); finish(parseVerdict(`PASS ${t} (5/5 cases) · first in the guild to pass it · rank: Apprentice`), "", "A1B2C3D4E5F60718293A4B5C6D7E8F90", pkgName()); }
  if (kind === "fail") { account = { address: "g1x7a5t0d4c2u9hqn8w3e6k0r5mz2v4sxyq9", chainId: CFG.chainId }; wallet("ready"); finish(parseVerdict(`FAIL ${t} (2/5 cases): input "Zoë", want "Hello, Zoë!", got "hello Zoë"`), "", "9F8E7D6C5B4A39281706F5E4D3C2B1A0", pkgName()); }
  if (kind === "pass" || kind === "fail") { lastDeployed = pkgPath(account.address).replace(/\d+$/, m => m - 1 || 1); showProveAgain(); }
  if (kind === "settle") { account = { address: "g1x7a5t0d4c2u9hqn8w3e6k0r5mz2v4sxyq9", chainId: CFG.chainId }; wallet("ready"); showVerdict(`<p class="v-line">Deploying <code>${h(pkgPath(account.address))}</code></p>` + stepsHTML(1, { deploy: "Deployed · tx <code>OkjPpsnD…D46k=</code>", timer: countdownHTML(9, 15, "Letting the realm settle before grading") }), "busy"); }
  if (kind === "nowallet") wallet("missing");
  if (kind === "network") wallet("wrong", "test5");
  if (kind === "unadded") wallet("unadded");
  if (kind === "error") wallet("error", "Adena is locked. Unlock it and try again.");
}

/* ---------- boot ---------- */
window.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll(".addr").forEach(e => e.textContent = CFG.addr);
  $("hallLink").href = HALL;
  $("snippet").innerHTML = highlight(`import "gno.land/r/${CFG.addr}/journeyman"

// only proven builders may post
if !journeyman.HasSolved(caller, "ledger") {
\tpanic("finish the ledger trial first")
}
rank := journeyman.RankOf(caller) // Visitor … Master`);
  buildTrialUI();
  const code = $("code");
  let escaped = false;
  code.addEventListener("input", () => { code.dataset.dirty = "1"; paint(); });
  code.addEventListener("scroll", syncScroll);
  code.addEventListener("keydown", e => {
    if (e.key === "Escape") { escaped = true; return; }
    if (e.key === "Tab" && !e.shiftKey && !escaped && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      document.execCommand ? document.execCommand("insertText", false, "\t") : code.setRangeText("\t", code.selectionStart, code.selectionEnd, "end");
      paint();
    }
    if (e.key !== "Escape") escaped = false;
  });
  $("pkgname").addEventListener("input", () => { code.value = code.value.replace(/^package \w+/, "package " + pkgName()); paint(); updateCli(); if (account) wallet("ready"); });
  $("reset").addEventListener("click", setCode);
  $("deploy").addEventListener("click", deploy);
  $("prove").addEventListener("click", () => prove());
  document.addEventListener("click", e => { if (e.target.closest("[data-retry]")) loadHall(); });
  wallet("idle");
  loadTrial("greet");
  loadHall();
  if (q.get("preview")) preview(q.get("preview"));
});
