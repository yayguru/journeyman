// Journeyman web client. Static, no build step. Reads the realm over RPC
// (vm/qrender) and deploys learner realms through the Adena wallet.
const CFG = {
  addr: "g1gw5uq9a0j2l2z4hr0fsucs4phchygwnu5jzlxx",
  rpc: "https://rpc.onyx.testnets.gno.land:443",
  chainId: "onyx-1",
  gnoweb: "https://onyx.testnets.gno.land",
};
// ?rpc=http://127.0.0.1:26657&chain=dev&web=http://127.0.0.1:8888 for local gnodev
const q = new URLSearchParams(location.search);
if (q.get("rpc")) CFG.rpc = q.get("rpc");
if (q.get("chain")) CFG.chainId = q.get("chain");
if (q.get("web")) CFG.gnoweb = q.get("web");
const REALM = `gno.land/r/${CFG.addr}/journeyman`;
const TRIALS = [
  ["greet", "1 · Greet the patron"], ["fizzbuzz", "2 · FizzBuzz at the bar"],
  ["reverse", "3 · Read the rune backwards"], ["primes", "4 · Count the prime kegs"],
  ["tally", "5 · Tally the tavern talk"], ["counter", "6 · Keep the tab"],
  ["ledger", "7 · Run the house ledger"],
];
const $ = (id) => document.getElementById(id);
let account = null;

function b64(s) { return btoa(String.fromCharCode(...new TextEncoder().encode(s))); }
function unb64(s) { return new TextDecoder().decode(Uint8Array.from(atob(s), c => c.charCodeAt(0))); }

async function render(path) {
  const body = { jsonrpc: "2.0", id: 1, method: "abci_query",
    params: { path: "vm/qrender", data: b64(`${REALM}:${path}`) } };
  const r = await fetch(CFG.rpc, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json();
  const resp = j.result && j.result.response;
  if (!resp || resp.Error || !resp.ResponseBase || !resp.ResponseBase.Data) throw new Error((resp && resp.Log) || "render failed");
  return unb64(resp.ResponseBase.Data);
}

function md(text) {
  // gnoweb links are site-relative; point them at the chain's gnoweb
  const fixed = text.replace(/\]\(\/r\//g, `](${CFG.gnoweb}/r/`);
  const html = window.marked ? marked.parse(fixed) : `<pre>${escapeHtml(fixed)}</pre>`;
  return html.replace(/<a href=/g, '<a target="_blank" rel="noopener" href=');
}
function escapeHtml(s) { return s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
function section(text, title) {
  const i = text.indexOf(`## ${title}`);
  if (i < 0) return "";
  const rest = text.slice(i + title.length + 3);
  const j = rest.indexOf("\n## ");
  return j < 0 ? rest : rest.slice(0, j);
}

async function loadHall() {
  try {
    const home = await render("");
    const m = home.match(/\| (\d+) \| (\d+) \| (\d+) \|/);
    $("stats").textContent = m ? `${m[1]} players · ${m[2]} attempts · ${m[3]} passes on Onyx testnet` : "Live on Onyx testnet";
    $("board").innerHTML = md(section(home, "Leaderboard"));
    $("recent").innerHTML = md(section(home, "Latest attempts"));
  } catch (e) {
    $("stats").textContent = "Could not reach the testnet RPC right now: " + e.message;
    $("board").textContent = $("recent").textContent = "Unavailable.";
  }
}

let starter = "";
async function loadTrial(id) {
  $("pkgname").value = id + "1";
  $("brief").textContent = "Loading trial from chain…";
  try {
    const page = await render("trial/" + id);
    const intro = page.split("## Starter realm")[0];
    $("brief").innerHTML = md(intro.replace(/^# .*\n/, (h) => h.replace("# ", "### ")));
    const code = section(page, "Starter realm").match(/```go\n([\s\S]*?)```/);
    starter = code ? code[1] : "";
    setCode();
  } catch (e) {
    $("brief").textContent = "Could not load the trial: " + e.message;
  }
}
function setCode() {
  $("code").value = starter.replace(/^package \w+/, "package " + pkgName());
  updateCli();
}
function pkgName() { return ($("pkgname").value || "mytrial").toLowerCase().replace(/[^a-z0-9_]/g, ""); }
function pkgPath(addr) { return `gno.land/r/${addr || "<your-address>"}/${pkgName()}`; }
function gnomod(addr) { return `module = "${pkgPath(addr)}"\ngno = "0.9"\n`; }
function updateCli() {
  const a = account && account.address;
  const r = CFG.rpc.replace(/^https?:\/\//, "").includes(":") ? CFG.rpc : CFG.rpc + ":443";
  $("cli").textContent =
`# mytrial/gnomod.toml
${gnomod(a)}
gnokey maketx addpkg -pkgdir mytrial -pkgpath ${pkgPath(a)} \\
  -gas-fee 1000000ugnot -gas-wanted 30000000 -broadcast \\
  -chainid ${CFG.chainId} -remote ${r} <your-key>

gnokey maketx call -pkgpath ${pkgPath(a)} -func Prove \\
  -gas-fee 1000000ugnot -gas-wanted 40000000 -broadcast \\
  -chainid ${CFG.chainId} -remote ${r} <your-key>`;
}

async function connect() {
  if (!window.adena) { show("Adena wallet not found. Install it from https://adena.app or use the gnokey steps below.", true); return; }
  try {
    await window.adena.AddEstablish("Journeyman");
    try { await window.adena.SwitchNetwork(CFG.chainId); } catch (_) { /* user may already be on it */ }
    const acc = await window.adena.GetAccount();
    if (!acc || !acc.data || !acc.data.address) throw new Error(acc && acc.message || "no account");
    account = acc.data;
    $("who").textContent = "Connected: " + account.address + (account.chainId ? " · " + account.chainId : "");
    $("deploy").disabled = false;
    updateCli();
  } catch (e) { show("Could not connect: " + (e.message || e), true); }
}

function show(text, bad) {
  const el = $("result");
  el.hidden = false;
  el.className = "result" + (bad ? " bad" : "");
  el.textContent = text;
}

async function deploy() {
  if (!account) return;
  const name = pkgName();
  const code = $("code").value.replace(/^package \w+/, "package " + name);
  const path = pkgPath(account.address);
  show(`Deploying ${path} and asking the guild to grade it…`);
  $("deploy").disabled = true;
  try {
    const res = await window.adena.DoContract({
      messages: [
        { type: "/vm.m_addpkg", value: { creator: account.address, deposit: "",
          package: { name, path, files: [{ name: name + ".gno", body: code }, { name: "gnomod.toml", body: gnomod(account.address) }] } } },
        { type: "/vm.m_call", value: { caller: account.address, send: "", pkg_path: path, func: "Prove", args: [] } },
      ],
      gasFee: 2000000,
      gasWanted: 60000000,
      memo: "journeyman",
    });
    if (res.status !== "success") throw new Error(res.message || JSON.stringify(res));
    let verdict = "";
    try {
      const data = res.data && res.data.deliverTx && res.data.deliverTx.ResponseBase && res.data.deliverTx.ResponseBase.Data;
      if (data) verdict = unb64(data).trim();
    } catch (_) { /* fall back to the player page */ }
    const page = await render("player/" + account.address);
    const fail = page.match(/> Last failure: (.*)/);
    show((verdict || "Graded.") + (fail && !/PASS/.test(verdict) ? "\n" + fail[1] : "") +
      `\n\nTx ${res.data && res.data.hash}\nYour profile: ${CFG.gnoweb}/r/${CFG.addr}/journeyman:player/${account.address}` +
      `\nDeployed code can't change: to retry, fix it and bump the package name (${name} → ${bump(name)}).`, /FAIL/.test(verdict));
    $("pkgname").value = bump(name);
    loadHall();
  } catch (e) {
    show("Transaction failed: " + (e.message || e) + "\nIf your code panicked or did not compile, nothing was recorded. Fix it and try again.", true);
  } finally { $("deploy").disabled = false; }
}
function bump(n) { const m = n.match(/^(.*?)(\d+)$/); return m ? m[1] + (parseInt(m[2], 10) + 1) : n + "2"; }

window.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll(".addr").forEach(e => e.textContent = CFG.addr);
  $("hallLink").href = `${CFG.gnoweb}/r/${CFG.addr}/journeyman`;
  for (const [id, label] of TRIALS) {
    const o = document.createElement("option"); o.value = id; o.textContent = label; $("trial").appendChild(o);
  }
  $("trial").addEventListener("change", e => loadTrial(e.target.value));
  $("pkgname").addEventListener("input", () => { $("code").value = $("code").value.replace(/^package \w+/, "package " + pkgName()); updateCli(); });
  $("connect").addEventListener("click", connect);
  $("deploy").addEventListener("click", deploy);
  loadTrial("greet");
  loadHall();
});
