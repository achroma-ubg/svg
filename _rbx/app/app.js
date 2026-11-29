// rbxweb Roblox UI: home, friends, search (experiences + people), game page.
// Each page is one call to our own /api/ui/* (the server does the Roblox
// fan-out). Routing is by hash: #/  #/friends  #/search?q=..&tab=people  #/game/<placeId>
"use strict";

const svg = (d) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const I = {
  back: svg('<path d="m15 18-6-6 6-6"/>'),
  search: svg('<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>'),
  x: svg('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>'),
  robux: svg('<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><rect x="9" y="9" width="6" height="6" rx="1"/>'),
  logout: svg('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>'),
  pad: svg('<line x1="6" x2="10" y1="11" y2="11"/><line x1="8" x2="8" y1="9" y2="13"/><line x1="15" x2="15.01" y1="12" y2="12"/><line x1="18" x2="18.01" y1="10" y2="10"/><path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z"/>'),
  users: svg('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>'),
  thumb: svg('<path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/>'),
  eye: svg('<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>'),
  play: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><polygon points="6 3 20 12 6 21 6 3"/></svg>',
  right: svg('<path d="m9 18 6-6-6-6"/>'),
  plus: svg('<path d="M5 12h14"/><path d="M12 5v14"/>'),
  check: svg('<path d="M20 6 9 17l-5-5"/>'),
  gauge: svg('<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>'),
  verified: '<svg class="vf" viewBox="0 0 24 24" aria-label="Verified"><path fill="currentColor" d="M12 1.5 14.6 4l3.6-.4.7 3.5 3.1 1.9-1.5 3.3 1.5 3.3-3.1 1.9-.7 3.5-3.6-.4L12 22.5 9.4 20l-3.6.4-.7-3.5L2 15l1.5-3.3L2 8.4l3.1-1.9.7-3.5L9.4 4z"/><path d="m8 12 2.6 2.6L16 9.2" fill="none" stroke="#000" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};
const at = (u) => u && u.username ? "@" + u.username : "";
const esc = (s) => String(s ?? "").replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (n) => n == null ? "" : n >= 1e9 ? (n / 1e9).toFixed(1).replace(/\.0$/, "") + "B" : n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M" : n >= 1e4 ? Math.round(n / 1e3) + "K" : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, "") + "K" : String(n);
// Images: lazy + async decode, fixed box, so long lists cost only what's on screen.
const img = (src, w, h = w, alt = "") => src ? `<img src="${esc(src)}" width="${w}" height="${h}" loading="lazy" decoding="async" alt="${esc(alt)}">` : "";
const $page = document.getElementById("page");
const state = { robux: null };

// ---------- data ----------
const framed = window.top !== window;   // shown inside Achroma
// Jar mode (served by the engine at /_rbx/app/): the data comes from the
// page's own service worker (__RBX_API__ = /_rbx/api), which calls Roblox
// with the session kept in this browser. Otherwise: the login server's /api.
const JAR = !!window.__RBX_JAR__;
const API = window.__RBX_API__ || "/api";
const apiUrl = (path) => API + path.replace(/^\/api/, "");
// Signed out in jar mode: back to the sign-in (inside Achroma, the Roblox tab
// shows it when told).
function toSignIn() {
  if (framed) parent.postMessage({ type: "webblox:signed-out" }, "*");
  else location.href = "/_rbx/signin" + (location.pathname.startsWith("/_rbx/app-staging/") ? "?stage=1" : "");
}
async function api(path) {
  const r = await fetch(apiUrl(path), { headers: { accept: "application/json" } });
  if (r.status === 401 && JAR) { toSignIn(); throw new Error("signed out"); }
  if (r.status === 401) {
    // On its own: go to the sign-in page. Inside Achroma the sign-in can't run
    // in a frame (it needs its own tab), so show a card that opens it.
    if (framed) signInCard(); else location.href = "/";
    throw new Error("signed out");
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `request failed (${r.status})`);
  return j;
}

let toastTimer;
function toast(msg) {
  let t = document.querySelector(".toast");
  if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); document.body.append(t); }
  t.textContent = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.remove(), 5000);
}

// Play / Join: open the tab right away (inside the click, so it isn't blocked
// as a pop-up), then point it at the engine once the session is handed over.
//
// Inside Achroma the player opens as an Achroma tab instead: ask the page
// that holds this frame (pages/webblox.html) to open it, and fall back to a
// browser tab if nothing answers.
function playInAchroma(url, title) {
  return new Promise((resolve) => {
    const onMsg = (e) => {
      if (e.source !== parent || e.data?.type !== "webblox:play:ok") return;
      clearTimeout(timer); removeEventListener("message", onMsg); resolve(true);
    };
    const timer = setTimeout(() => { removeEventListener("message", onMsg); resolve(false); }, 1500);
    addEventListener("message", onMsg);
    parent.postMessage({ type: "webblox:play", url, title }, location.ancestorOrigins?.[0] || "*");
  });
}
async function launch(placeId, job, btn) {
  // Jar mode: the engine is this same origin, so the game runs right here.
  if (JAR) {
    if (btn) { btn.disabled = true; btn.textContent = job ? "Joining…" : "Starting…"; }
    try { location.href = (await api(`/api/launch?placeId=${encodeURIComponent(placeId)}${job ? `&job=${encodeURIComponent(job)}` : ""}`)).url; }
    catch (e) { if (btn) btn.disabled = false; toast(e.message); }
    return;
  }
  const win = framed ? null : window.open("about:blank", "_blank");
  const label = btn?.innerHTML;
  if (btn) { btn.disabled = true; btn.textContent = job ? "Joining…" : "Starting…"; }
  try {
    const r = await api(`/api/launch?placeId=${encodeURIComponent(placeId)}${job ? `&job=${encodeURIComponent(job)}` : ""}`);
    if (framed) {
      const title = (btn?.closest(".wide,.sq")?.querySelector(".gname")?.textContent || document.querySelector("h1")?.textContent || "").trim();
      if (!(await playInAchroma(r.url, title))) window.open(r.url, "_blank");
    } else if (win) win.location.href = r.url; else location.href = r.url;
  } catch (e) {
    if (win) win.close();
    toast(e.message);
  } finally { if (btn) { btn.disabled = false; btn.innerHTML = label; } }
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-play]");
  if (b) { e.preventDefault(); e.stopPropagation(); launch(b.dataset.play, b.dataset.job || "", b); }
});

// ---------- shared pieces ----------
function topRow({ back = true, query = "", placeholder = "Search experiences", tab = "", live = false } = {}) {
  return `<div class="top">
    ${back ? `<button class="back" aria-label="Back" onclick="history.length>1?history.back():(location.hash='#/')">${I.back}</button>` : ""}
    <form class="search" role="search" onsubmit="event.preventDefault();const q=this.q.value.trim();if(q)location.hash='#/search?q='+encodeURIComponent(q)+'${tab ? `&tab=${tab}` : ""}'">${I.search}
      <input name="q" type="search" placeholder="${placeholder}" aria-label="${placeholder}" value="${esc(query)}" autocomplete="off">
      ${query && !live ? `<button type="button" class="clear" aria-label="Clear search" onclick="this.form.q.value='';this.form.q.focus()">${I.x}</button>` : ""}
    </form>
    <div class="gap"></div>
    ${state.robux != null ? `<div class="pill" title="Robux">${I.robux}${state.robux.toLocaleString()}</div>` : ""}
    <a class="round" aria-label="Performance" title="Performance" href="#/settings">${I.gauge}</a>
    <button class="round" aria-label="Sign out" title="Sign out" onclick="signOut()">${I.logout}</button>
  </div>`;
}
async function signOut() {
  if (!confirm("Sign out of Roblox here?")) return;
  await fetch(apiUrl("/api/session"), { method: "DELETE" }).catch(() => {});
  if (JAR) { toSignIn(); return; }
  location.href = "/";
}
window.signOut = signOut;

const secH = (title, n, all) => `<div class="sec-h"><h2>${esc(title)}</h2>${n != null ? `<span class="n">${n}</span>` : ""}${all ? `<a class="all" href="${all}">See all${I.right}</a>` : ""}</div>`;

function friendStatus(f) {
  if (f.game) return f.game.name || "In a game";
  if (f.location) return f.location;
  return f.presence === 1 ? "Online" : "Offline";
}
function friendCard(f) {
  const cls = f.game ? "playing" : f.presence === 0 ? "off" : "";
  const badge = f.game ? `<span class="pad">${I.pad}</span>` : f.presence === 3 ? '<span class="dot studio"></span>' : f.presence ? '<span class="dot"></span>' : "";
  const attrs = f.game?.placeId ? `data-play="${f.game.placeId}" data-job="${esc(f.game.jobId || "")}" title="Join ${esc(f.name)}"` : `${f.id ? `data-user="${f.id}" ` : ""}title="${esc(f.name)}"`;
  return `<button class="friend ${cls}" ${attrs} aria-label="${esc(f.name)}, ${esc(friendStatus(f))}">
    <span class="av"><span class="face">${img(f.avatar, 74)}</span>${badge}</span>
    <span class="nm">${esc(f.name)}</span><span class="st">${esc(friendStatus(f))}</span>
  </button>`;
}
function wideCard(g) {
  return `<a class="wide" href="#/game/${g.placeId}">
    <div class="shot">${img(g.thumb || g.icon, 270, 152)}<button class="btn btn-white play" data-play="${g.placeId}">${I.play}Play</button></div>
    <div class="meta"><div class="ico">${img(g.icon, 48)}</div>
      <div class="txt"><div class="gname">${esc(g.name)}</div><div class="gsub"><span>${I.users}${fmt(g.playing)} playing</span></div></div></div>
  </a>`;
}
function sqCard(g) {
  return `<a class="sq" href="#/game/${g.placeId}">
    <div class="art">${img(g.icon, 150)}</div>
    <div class="gname" title="${esc(g.name)}">${esc(g.name)}</div>
    <div class="gsub">${g.rating != null ? `<span>${I.thumb}${g.rating}%</span>` : ""}<span>${I.users}${fmt(g.playing)}</span></div>
  </a>`;
}
function personTile(p, acts = "") {
  const state = p.game ? "playing" : p.presence === 0 ? "offline" : p.presence == null ? "plain" : "online";
  const badge = p.game ? `<span class="padb">${I.pad}</span>` : p.presence === 3 ? '<span class="dot studio"></span>' : p.presence ? '<span class="dot"></span>' : "";
  const line = p.game ? `<div class="st">${img(p.game.icon, 16)}<span>${esc(p.game.name || "In a game")}</span></div>`
    : p.sub ? `<div class="st"><span>${esc(p.sub)}</span></div>` : "";
  return `<div class="ptile ${state}"${p.id ? ` data-uid="${p.id}" tabindex="0" role="button" aria-label="Open ${esc(p.name)}'s profile"` : ""}>
    <div class="av"><div class="face">${img(p.avatar, 48)}</div>${badge}</div>
    <div class="who">
      <div class="nm"><span>${esc(p.name)}</span>${p.verified ? I.verified : ""}</div>
      ${p.handle ? `<div class="un">${esc(p.handle)}</div>` : ""}${line}
    </div>
    <div class="acts">${acts}</div>
  </div>`;
}
const loading = (rows = 2) => `<div style="display:flex;flex-direction:column;gap:26px">${Array.from({ length: rows }, () => '<div class="skel" style="height:150px"></div>').join("")}</div>`;
const failed = (e) => `<div class="state"><b>Couldn't load this page.</b> ${esc(e.message)}<br><button class="btn btn-ghost" onclick="route()">Try again</button></div>`;

// Signed out inside Achroma: open the sign-in in its own tab and wait for it.
let waitTimer;
function signInCard() {
  $page.innerHTML = `<section class="signin">
    <h1>Sign in to Roblox</h1>
    <p>Roblox's sign-in opens in a new tab. Use your existing account; the one-time email code is the easiest way in. When you're done, come back here and your home will load.</p>
    <a class="btn btn-white" href="/?from=achroma" target="_blank" rel="opener">Sign in to Roblox</a>
    <p class="hint" id="waiting" hidden>Waiting for you to finish signing in…</p>
  </section>`;
  $page.querySelector(".signin a").addEventListener("click", () => { document.getElementById("waiting").hidden = false; });
  clearInterval(waitTimer);
  waitTimer = setInterval(async () => {
    const s = await fetch("/api/session").then((r) => r.json()).catch(() => null);
    if (s?.loggedIn) { clearInterval(waitTimer); route(); }
  }, 2000);
}

// ---------- pages ----------
async function pageHome() {
  $page.innerHTML = topRow({ back: false }) + loading(3);
  const d = await api("/api/ui/home");
  state.robux = d.robux;
  const me = d.me || {};
  const last = d.continue?.[0];
  $page.innerHTML = topRow({ back: false }) + `
    <section class="hello">
      <div class="pfp">${img(me.avatar, 68)}</div>
      <div><h1>Welcome back, ${esc(me.displayName || me.name)}</h1>
        <p>${last ? `You were last playing ${esc(last.name)}` : `@${esc(me.name)}`}</p></div>
      <div class="gap"></div>
      ${last ? `<button class="btn btn-white" data-play="${last.placeId}">${I.play}Resume</button>` : ""}
    </section>
    <section>${secH("Friends", d.friendCount, "#/friends")}
      <div class="rail">${d.friends.length ? d.friends.map(friendCard).join("") : '<div class="state">No friends yet.</div>'}</div></section>
    ${d.continue?.length ? `<section>${secH("Continue")}<div class="rail">${d.continue.map(wideCard).join("")}</div></section>` : ""}
    ${(d.rails || []).map((r) => `<section>${secH(r.title)}<div class="rail">${r.games.map(sqCard).join("")}</div></section>`).join("")}`;
}

let friendsCache = null;
async function pageFriends() {
  $page.innerHTML = topRow() + loading(3);
  const d = friendsCache = await api("/api/ui/friends");
  const sub = [`${d.friends.length} friends`, d.requests ? `${d.requests} friend request${d.requests > 1 ? "s" : ""}` : "",
    d.following != null ? `${fmt(d.following)} following` : "", d.followers != null ? `${fmt(d.followers)} followers` : ""].filter(Boolean).join(", ");
  // The top search bar is the filter here: it narrows this list as you type,
  // and Enter searches all of Roblox for people (to add them).
  $page.innerHTML = topRow({ placeholder: "Filter friends, or press Enter to find people", tab: "people", live: true }) + `
    <div class="head"><div><h1>Friends</h1><p class="sub">${esc(sub)}</p></div></div>
    <div id="rlist"></div>
    <div id="flist"></div>`;
  if (d.requests) loadRequests();
  const draw = (q = "") => {
    if (!document.getElementById("flist")) return; // navigated away
    const ql = q.toLowerCase();
    const list = d.friends.filter((f) => !ql || f.name.toLowerCase().includes(ql) || f.username.toLowerCase().includes(ql));
    const tile = (f) => personTile({ ...f, handle: f.username && f.username !== f.name ? "@" + f.username : "", sub: f.game ? "" : friendStatus(f) },
      f.game?.placeId ? `<button class="sb w" data-play="${f.game.placeId}" data-job="${esc(f.game.jobId || "")}">Join</button>` : "");
    const groups = [
      ["Playing", list.filter((f) => f.presence === 2)],
      ["Online", list.filter((f) => f.presence === 1 || f.presence === 3)],
      ["Offline", list.filter((f) => f.presence === 0)],
    ];
    const PAGE = 60;
    document.getElementById("flist").innerHTML = groups.filter(([, l]) => l.length).map(([t, l]) => `<section style="margin-bottom:26px">${secH(t, l.length)}
      <div class="people" data-group="${t}">${l.slice(0, PAGE).map(tile).join("")}</div>
      ${l.length > PAGE ? `<div class="morebar"><button class="btn btn-ghost" data-more="${t}">Show ${l.length - PAGE} more</button></div>` : ""}</section>`).join("")
      || `<div class="state">${q ? `No friends match <b>${esc(q)}</b>.` : "No friends yet."}</div>`;
    document.querySelectorAll("[data-more]").forEach((b) => b.onclick = () => {
      const l = groups.find(([t]) => t === b.dataset.more)[1];
      document.querySelector(`[data-group="${b.dataset.more}"]`).insertAdjacentHTML("beforeend", l.slice(PAGE).map(tile).join(""));
      b.parentElement.remove();
    });
  };
  draw();
  let t; $page.querySelector(".top .search input").oninput = (e) => { clearTimeout(t); t = setTimeout(() => draw(e.target.value.trim()), 120); };
}

// Incoming friend requests, with Accept / Decline.
async function loadRequests() {
  const box = document.getElementById("rlist");
  if (!box) return;
  const r = await api("/api/ui/requests").catch(() => null);
  if (!r || !r.users.length) return;
  box.innerHTML = `<section style="margin-bottom:26px">${secH("Friend requests", r.users.length)}<div class="people">${r.users.map((u) =>
    personTile({ ...u, handle: at(u), sub: u.mutual ? `${u.mutual} mutual friend${u.mutual > 1 ? "s" : ""}` : "" },
      `<button class="sb w" data-fr="accept" data-uid="${u.id}">Accept</button><button class="sb" data-fr="decline" data-uid="${u.id}">Decline</button>`)).join("")}</div></section>`;
}

// Add / accept / decline from any list (event delegation).
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-fr]");
  if (!b || b.disabled) return;
  const action = b.dataset.fr, userId = b.dataset.uid;
  const row = b.closest(".acts, .uacts");
  const label = b.textContent;
  b.disabled = true; b.textContent = "…";
  let res;
  try { res = await (await fetch(apiUrl("/api/friend"), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ userId, action }) })).json(); }
  catch { res = { ok: false, error: "Couldn't reach Roblox." }; }
  if (!res.ok) { b.disabled = false; b.textContent = label; toast(res.error || "That didn't work."); return; }
  friendsCache = null;
  if (row?.classList.contains("uacts")) { toast(action === "add" ? "Friend request sent" : action === "accept" ? "Friend added" : action === "cancel" ? "Removed from friends" : "Request declined"); route(); return; }
  if (action === "add") row.innerHTML = '<span class="sb done">Request sent</span>';
  else if (action === "accept") { row.innerHTML = `<span class="sb done">${I.check}Friends</span>`; toast("Friend added"); }
  else if (action === "decline") b.closest(".ptile")?.remove();
  else if (action === "cancel") { row.innerHTML = '<span class="sb done">Removed</span>'; toast("Removed from friends"); }
});

// ---------- profile ----------
// Clicking a person opens their page here (#/user/<id>), never roblox.com.
const openUser = (id) => { location.hash = `#/user/${id}`; };
document.addEventListener("click", (e) => {
  const u = e.target.closest("[data-user]");
  if (u) { e.preventDefault(); openUser(u.dataset.user); return; }
  if (e.target.closest("button, a, [data-play]")) return;
  const t = e.target.closest(".ptile[data-uid]");
  if (t) openUser(t.dataset.uid);
});
document.addEventListener("keydown", (e) => {
  if ((e.key === "Enter" || e.key === " ") && e.target.matches?.(".ptile[data-uid]")) { e.preventDefault(); openUser(e.target.dataset.uid); }
});

async function pageUser(id) {
  const top = topRow({ placeholder: "Search people", tab: "people" });
  $page.innerHTML = top + loading(2);
  const u = await api(`/api/ui/profile?userId=${encodeURIComponent(id)}`);
  document.title = u.name + " · Roblox";
  const date = (s) => s ? new Date(s).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "";
  const where = u.game ? (u.game.name ? `Playing ${u.game.name}` : "In a game") : u.location ? u.location : u.presence === 1 ? "Online" : "Offline";
  const st = u.game ? "play" : u.presence ? "on" : "off";
  const name = esc(u.name);
  // Friend action, big. Join (when we can see their game) always comes first.
  const fr = u.status === "You" ? ""
    : u.status === "Friends" ? `<button class="big-ghost unfriend" data-fr="cancel" data-uid="${u.id}" onclick="if(!confirm('Remove ${name.replace(/'/g, "")} from your friends?'))event.stopImmediatePropagation()"><span class="is">${I.check}Friends</span><span class="un">Unfriend</span></button>`
    : u.status === "RequestSent" ? `<button class="big-ghost" disabled>Request sent</button>`
    : u.status === "RequestReceived" ? `<button class="${u.game?.placeId ? "big-ghost" : "play-big"}" data-fr="accept" data-uid="${u.id}">${I.check}Accept request</button><button class="big-ghost" data-fr="decline" data-uid="${u.id}">Decline</button>`
    : `<button class="${u.game?.placeId ? "big-ghost" : "play-big"}" data-fr="add" data-uid="${u.id}">${I.plus}Add friend</button>`;
  const join = u.game?.placeId ? `<button class="play-big" data-play="${u.game.placeId}" data-job="${esc(u.game.jobId || "")}">${I.play}Join ${name}</button>` : "";
  const theirFriend = (f) => `<a class="friend" href="#/user/${f.id}" title="${esc(f.name)}">
    <span class="av"><span class="face">${img(f.avatar, 74)}</span></span>
    <span class="nm">${esc(f.name)}</span><span class="st">${esc(at(f))}</span></a>`;
  $page.innerHTML = top + `
    <section class="hero user">
      <div class="media"><div class="main ustage ${st}">
        ${u.body ? `<img src="${esc(u.body)}" alt="${name}'s avatar" decoding="async">` : `<div class="uface">${img(u.avatar, 150)}</div>`}
        <span class="uchip ${st}">${u.game ? I.pad : "<i></i>"}<span>${esc(where)}</span></span>
      </div></div>
      <div class="info">
        <div class="ttl"><div class="ico round">${img(u.avatar, 60)}</div>
          <div><h1>${name}${u.verified ? I.verified : ""}</h1>${at(u) ? `<div class="by">${esc(at(u))}</div>` : ""}</div></div>
        <div class="gmeta">${u.friends != null ? `<span class="like">${I.users}${fmt(u.friends)} friends</span>` : ""}${u.followers != null ? `<span>${fmt(u.followers)} followers</span>` : ""}${u.following != null ? `<span>${fmt(u.following)} following</span>` : ""}</div>
        ${u.banned ? '<div class="desc">This account is banned.</div>'
          : u.about ? `<div class="desc" id="desc">${esc(u.about)}</div>${u.about.length > 160 || u.about.split("\n").length > 3 ? `<button class="more" onclick="const d=document.getElementById('desc');d.classList.toggle('open');this.textContent=d.classList.contains('open')?'Show less':'Read more'">Read more</button>` : ""}`
          : '<div class="desc none">No description yet.</div>'}
        ${join || fr ? `<div class="uacts">${join}${fr}</div>` : ""}
        <dl class="facts">
          ${u.friends != null ? `<dt>Friends</dt><dd>${fmt(u.friends)}</dd>` : ""}
          ${u.followers != null ? `<dt>Followers</dt><dd>${fmt(u.followers)}</dd>` : ""}
          ${u.following != null ? `<dt>Following</dt><dd>${fmt(u.following)}</dd>` : ""}
          ${u.created ? `<dt>Joined</dt><dd>${date(u.created)}</dd>` : ""}
        </dl>
      </div>
    </section>
    ${u.playing ? `<section>${secH("Playing now")}<div class="rail">${wideCard(u.playing)}</div></section>` : ""}
    ${u.theirFriends?.length ? `<section>${secH("Friends", u.friends)}<div class="rail">${u.theirFriends.map(theirFriend).join("")}</div></section>` : ""}
    ${u.favourites?.length ? `<section>${secH("Favourite experiences", u.favourites.length)}<div class="rail">${u.favourites.map(sqCard).join("")}</div></section>` : ""}`;
}


async function pageSearch(params) {
  const q = (params.get("q") || "").trim();
  const tab = params.get("tab") === "people" ? "people" : "experiences";
  const tabs = `<nav class="tabs" style="margin-top:-8px">
    <a class="tab ${tab === "experiences" ? "on" : ""}" href="#/search?q=${encodeURIComponent(q)}">Experiences</a>
    <a class="tab ${tab === "people" ? "on" : ""}" href="#/search?q=${encodeURIComponent(q)}&tab=people">People</a></nav>`;
  const head = `<div class="head"><div><h1>Results for <q>${esc(q)}</q></h1></div></div>`;
  const top = topRow({ query: q, placeholder: tab === "people" ? "Search people" : "Search experiences", tab: tab === "people" ? "people" : "" });
  $page.innerHTML = top + head + tabs + loading(2);
  if (tab === "people") {
    const d = await api(`/api/ui/search?type=people&q=${encodeURIComponent(q)}`);
    const act = (u) => u.status === "Friends" ? `<span class="sb done">${I.check}Friends</span>`
      : u.status === "RequestSent" ? '<span class="sb done">Request sent</span>'
      : u.status === "You" ? '<span class="sb done">You</span>'
      : u.status === "RequestReceived" ? `<button class="sb w" data-fr="accept" data-uid="${u.id}">Accept</button>`
      : `<button class="sb w" data-fr="add" data-uid="${u.id}">${I.plus || ""}Add friend</button>`;
    $page.innerHTML = top + head + tabs + (d.users.length
      ? `<section>${secH("Roblox", d.users.length)}<div class="people">${d.users.map((u) => personTile({ ...u, handle: at(u) }, act(u))).join("")}</div></section>`
      : `<div class="state">${esc(d.error || `No people found for “${q}”.`)}</div>`);
  } else {
    const d = await api(`/api/ui/search?q=${encodeURIComponent(q)}`);
    $page.innerHTML = top + head + tabs + (d.games.length
      ? `<section><div class="games">${d.games.map(sqCard).join("")}</div></section>`
      : `<div class="state">No experiences found for <b>${esc(q)}</b>. Try a shorter name.</div>`);
  }
}

async function pageGame(placeId) {
  $page.innerHTML = topRow() + loading(2);
  const g = await api(`/api/ui/game?placeId=${encodeURIComponent(placeId)}`);
  document.title = g.name + " · Roblox";
  const media = g.media.length ? g.media : g.icon ? [g.icon] : [];
  const date = (s) => s ? new Date(s).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "";
  const server = (s) => {
    const f = s.friends[0];
    const faces = [...s.friends.map((x) => x.avatar), ...s.faces].slice(0, 5);
    return `<div class="server ${f ? "has-friend" : ""}">
      <div class="faces">${faces.map((u) => img(u, 34)).join("")}${s.playing > faces.length ? `<span class="more-n">+${s.playing - faces.length}</span>` : ""}</div>
      <div class="server-row"><div><div class="server-who">${f ? `${esc(f.name)} is here` : `${s.playing} of ${s.maxPlayers} players`}</div>
        <div class="server-sub">${f ? `${s.playing} of ${s.maxPlayers} players` : s.ping ? `${s.ping} ms ping` : ""}</div></div>
      <button class="join" data-play="${g.placeId}" data-job="${esc(s.id)}">Join</button></div></div>`;
  };
  $page.innerHTML = topRow() + `
    <section class="hero">
      <div class="media">
        <div class="main">${media[0] ? `<img id="mainshot" src="${esc(media[0])}" alt="${esc(g.name)} screenshot" decoding="async">` : ""}</div>
        ${media.length > 1 ? `<div class="thumbs">${media.slice(0, 5).map((m, i) => `<button class="${i ? "" : "on"}" data-shot="${esc(m)}" aria-label="Screenshot ${i + 1}">${img(m, 120, 68)}</button>`).join("")}</div>` : ""}
      </div>
      <div class="info">
        <div class="ttl"><div class="ico">${img(g.icon, 60)}</div>
          <div><h1>${esc(g.name)}</h1><div class="by">By <b>${esc(g.creator.name)}</b>${g.creator.verified ? I.verified : ""}</div></div></div>
        <div class="gmeta">${g.rating != null ? `<span class="like">${I.thumb}${g.rating}%</span>` : ""}<span>${I.users}${fmt(g.playing)} playing</span><span>${I.eye}${fmt(g.visits)} visits</span></div>
        ${g.description ? `<div class="desc" id="desc">${esc(g.description)}</div><button class="more" onclick="const d=document.getElementById('desc');d.classList.toggle('open');this.textContent=d.classList.contains('open')?'Show less':'Read more'">Read more</button>` : ""}
        <button class="play-big" data-play="${g.placeId}">${I.play}Play</button>
        <dl class="facts">
          ${g.maxPlayers ? `<dt>Server size</dt><dd>${g.maxPlayers}</dd>` : ""}
          ${g.favorites != null ? `<dt>Favourites</dt><dd>${fmt(g.favorites)}</dd>` : ""}
          ${g.genre ? `<dt>Genre</dt><dd>${esc(g.genre)}</dd>` : ""}
          ${g.updated ? `<dt>Updated</dt><dd>${date(g.updated)}</dd>` : ""}
          ${g.created ? `<dt>Created</dt><dd>${date(g.created)}</dd>` : ""}
        </dl>
      </div>
    </section>
    ${g.friendsHere.length ? `<section>${secH("Friends playing", g.friendsHere.length)}<div class="rail">${g.friendsHere.map((f) => friendCard({ ...f, presence: 2, game: { name: g.name, placeId: g.placeId, jobId: f.jobId } })).join("")}</div></section>` : ""}
    <section>${secH("Servers")}${g.servers.length ? `<div class="servers">${g.servers.map(server).join("")}</div>` : '<div class="state">No open servers right now. Play starts a new one.</div>'}</section>`;
  $page.querySelectorAll("[data-shot]").forEach((b) => b.onclick = () => {
    document.getElementById("mainshot").src = b.dataset.shot;
    $page.querySelectorAll("[data-shot]").forEach((x) => x.classList.toggle("on", x === b));
  });
}

// ---------- performance settings ----------
// Read by the game page's hook.js (same origin, same keys), so a choice here
// applies from the next game. "Auto" = what hook.js picks from the device.
const PERF = { tier: "rbxweb.perf", fps: "rbxweb.fps", res: "rbxweb.res", res3d: "rbxweb.res3d", meter: "rbxweb.meter" };
// Leaving a game returns to whichever copy of this app the player came from.
try { sessionStorage.setItem("rbxweb.appPath", location.pathname); } catch { /* storage blocked */ }
const lsGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* storage blocked */ } };
function deviceTier() {
  const mem = navigator.deviceMemory || 0, cores = navigator.hardwareConcurrency || 0;
  return (mem && mem <= 4) || (cores && cores <= 4) ? "performance" : (mem && mem <= 8) || (cores && cores <= 8) ? "balanced" : "quality";
}
const TIER_NAME = { performance: "Performance", balanced: "Balanced", quality: "Quality" };
function pageSettings() {
  document.title = "Performance";
  const auto = deviceTier();
  const row = (key, title, sub, opts) => {
    const cur = lsGet(PERF[key]);
    return `<div class="set-row"><div class="set-text"><b>${title}</b><span>${sub}</span></div>
      <div class="seg" role="radiogroup" aria-label="${title}">${opts.map(([v, label]) =>
        `<button type="button" role="radio" aria-checked="${(cur ?? "") === v}" class="${(cur ?? "") === v ? "on" : ""}" data-set="${key}" data-v="${v}">${label}</button>`).join("")}</div></div>`;
  };
  $page.innerHTML = topRow({}) + `<section class="settings">
    <h1>Performance</h1>
    <p class="set-intro">Applies from your next game. If games lag, try Performance and a 30 fps cap.</p>
    ${row("tier", "Graphics", `Auto picks ${TIER_NAME[auto]} on this device.`, [["", "Auto"], ["performance", "Performance"], ["balanced", "Balanced"], ["quality", "Quality"]])}
    ${row("fps", "Frame-rate cap", "A steady lower rate feels smoother than an uneven high one. Auto caps Performance at 30.", [["", "Auto"], ["30", "30"], ["45", "45"], ["60", "60"], ["off", "No cap"]])}
    ${row("res", "Resolution", "Low draws fewer pixels and scales up: the biggest speed-up on slow machines.", [["", "Auto"], ["low", "Low"], ["full", "Full"]])}
    ${row("res3d", "3D resolution", "Draws the game world at a lower resolution and keeps menus and text sharp. For 60 fps on a Chromebook, try 480p with a 60 cap.", [["", "Auto"], ["720", "720p"], ["540", "540p"], ["480", "480p"], ["360", "360p"]])}
    ${row("meter", "FPS counter", "Shows the frame rate in the corner during games, to compare settings.", [["", "Off"], ["1", "On"]])}
    <p class="set-note">Performance also shortens the view distance, simplifies shadows, lighting and textures, and turns off grass and clouds.</p>
  </section>`;
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-set]");
  if (!b) return;
  lsSet(PERF[b.dataset.set], b.dataset.v || null);
  b.parentElement.querySelectorAll("button").forEach((x) => { const on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-checked", on); });
  toast("Saved. Applies from your next game.");
});

// ---------- router ----------
async function route() {
  const h = location.hash.slice(1) || "/";
  const [path, qs] = h.split("?");
  const params = new URLSearchParams(qs || "");
  document.title = "Roblox";
  window.scrollTo(0, 0);
  try {
    if (path === "/friends") await pageFriends();
    else if (path === "/search" && params.get("q")) await pageSearch(params);
    else if (path.startsWith("/game/")) await pageGame(path.slice(6).replace(/\D/g, ""));
    else if (path.startsWith("/user/")) await pageUser(path.slice(6).replace(/\D/g, ""));
    else if (path === "/settings") pageSettings();
    else await pageHome();
  } catch (e) {
    if (e.message !== "signed out") $page.innerHTML = topRow({ back: path !== "/" }) + failed(e);
  }
}
window.route = route;
addEventListener("hashchange", route);
route();

// Fetch the game engine (~28 MB compressed) in the background while the
// player browses, once per engine version, so pressing Play doesn't start the
// download from zero. Skipped on data saver and on slow (2G-ish) links.
setTimeout(async () => {
  try {
    const c = navigator.connection;
    if (c && (c.saveData || /2g/.test(c.effectiveType || ""))) return;
    const { version, files } = await (await fetch("/_rbx/engine", { cache: "no-store" })).json();
    if (!version || localStorage.getItem("rbx-engine-warm") === version) return;
    for (const f of files) {
      const r = await fetch(f, { priority: "low" });
      if (!r.ok) return;
      await r.arrayBuffer();               // read to the end so the browser keeps it
    }
    localStorage.setItem("rbx-engine-warm", version);
  } catch { /* warming is only a head start */ }
}, 4000);
