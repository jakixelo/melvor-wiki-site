"use strict";
// Melvor discovery wiki. Data: data/<player>.json (what each of us found), data/<player>.world.json (what the
// game's menus show each of us), data/<player>.icons.json (item pictures). Notes: notes/*.md. All on the data branch.

const CFG = window.WIKI_CONFIG || {};
const BRANCH = CFG.branch || "data";
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));
const enc = encodeURIComponent;
const fmt = n => Number(n || 0).toLocaleString();
const pct = x => x == null ? "" : x >= 0.995 ? "100%" : x >= 0.1 ? `${(x * 100).toFixed(1).replace(/\.0$/, "")}%` : x >= 0.001 ? `${(x * 100).toFixed(2)}%` : `${+(x * 100).toPrecision(2)}%`;
const secs = ms => `${+(ms / 1000).toFixed(2)}s`;
const ago = d => { if (!d) return ""; const s = (Date.now() - new Date(d)) / 1000; if (s < 60) return "just now"; if (s < 3600) return Math.floor(s / 60) + " min ago"; if (s < 86400) return Math.floor(s / 3600) + " h ago"; return Math.floor(s / 86400) + " d ago"; };
const dur = ms => { const m = Math.floor(Math.max(0, ms) / 60000); if (m < 1) return "<1 min"; if (m < 60) return m + " min"; const h = Math.floor(m / 60); if (h < 24) return m % 60 ? `${h} h ${m % 60} min` : `${h} h`; return h % 24 ? `${Math.floor(h / 24)} d ${h % 24} h` : `${Math.floor(h / 24)} d`; };
const date = d => d ? new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "";
const pColor = p => `var(--p${Math.max(0, (CFG.players || []).indexOf(p)) % 5})`;
const who = p => `<span class="who" style="color:${pColor(p)}">${esc(p)}</span>`;
const human = k => String(k).replace(/^\$/, "").replace(/^Base(?=[A-Z])/, "").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " ").replace(/^./, c => c.toUpperCase());
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const cleanText = s => String(s || "").replace(/^(?:[A-Za-z0-9_]+\.){2,}([A-Za-z0-9_]+):\s*/, "").replace(/\[img[^\]]*\]\S+\s*/g, "").replace(/\[\/?[a-z]+(=[^\]]*)?\]/gi, "").trim();
const KIND_LABEL = {
  FishingRecipe: "Fishing spots", MiningRecipe: "Rocks", WoodcuttingRecipe: "Trees", ThievingRecipe: "Thieving targets",
  CookingRecipe: "Cooking recipes", FarmingRecipe: "Crops", GrainMillRecipe: "Grain mill", FiremakingRecipe: "Logs to burn",
  HerbloreRecipe: "Potions", ArtisanRecipe: "Recipes", AgilityObstacle: "Obstacles", AstrologyConstellation: "Constellations",
  HuntingAnimal: "Animals", RanchingAnimal: "Animals", RanchingAnimalVariant: "Animal variants", HerblorePotionGroup: "Potion groups",
  Enemy: "Monsters", CombatArea: "Combat areas", Dungeon: "Dungeons", Quest: "Quests", FishingLocation: "Fishing areas",
  ThievingLocation: "Thieving areas", RecipeCategory: "Categories",
  AstrologyNode: "Constellation nodes", AgilityCourse: "Courses", Pet: "Pets",
  ShopPurchase: "Shop purchases", ItemUpgrade: "Item upgrades", MagicSpell: "Spells", Prayer: "Prayers", Imbuement: "Imbuements",
  SlayerMaster: "Slayer masters", MasteryGuildBonus: "Mastery guild bonuses", RareBonusesEvent: "Rare events",
  ThievingDistraction: "Distractions", ThievingHeistBonus: "Heist bonuses", FiremakingBonfire: "Bonfires", FiremakingEvent: "Events",
  FarmingPlot: "Plots", HuntingAnimalSpecies: "Species", HuntingLocation: "Hunting grounds", AstrologyObservationEvent: "Observations",
  AstrologyTableEvent: "Events", AstrologyItemEvent: "Events", AstrologyBonusesEvent: "Events", RanchingLand: "Land", RanchingEnclosure: "Enclosures",
  RanchingEnclosureUpgrade: "Enclosure upgrades", GrainMill: "Grain mill",
};
const NOISE_KINDS = new Set(["RecipeCategory", "FishingLocation", "ThievingLocation", "HerblorePotionGroup", "RanchingAnimalVariant",
  "ShopCategory", "MasteryGuildCategory", "FarmingCategory", "FarmingMillCategory", "QuestCategory", "RanchingCategory", "SpellBook", "AgilityLocation"]);

// ------------------------------------------------------------------ theme & menu
try { const t = localStorage.getItem("theme"); if (t) document.documentElement.dataset.theme = t; } catch {}
$("#theme").onclick = () => {
  const cur = document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  document.documentElement.dataset.theme = cur === "dark" ? "light" : "dark";
  try { localStorage.setItem("theme", document.documentElement.dataset.theme); } catch {}
};
$("#menu").onclick = () => $("#side").classList.toggle("open");

// ------------------------------------------------------------------ GitHub (private repo, the viewer's own token)
let TOKEN = ""; try { TOKEN = localStorage.getItem("ghToken") || ""; } catch {}
// Testing: index.html?local reads files from ./local/ (copies of the data branch) instead of GitHub.
const LOCAL = new URLSearchParams(location.search).has("local");
if (LOCAL) TOKEN = "local";
const ghHeaders = accept => ({ Authorization: `Bearer ${TOKEN}`, Accept: accept });
const contentsUrl = path => `https://api.github.com/repos/${CFG.repo}/contents/${path}`;
async function getJson(path) {
  if (LOCAL) { const r = await fetch(`local/${path}`, { cache: "no-store" }); return r.ok ? r.json() : null; }
  const r = await fetch(`${contentsUrl(path)}?ref=${enc(BRANCH)}`, { cache: "no-store", headers: ghHeaders("application/vnd.github.raw+json") });
  if (r.status === 404) return null;
  if (r.status === 401 || r.status === 403) throw Object.assign(new Error("auth"), { auth: true });
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
  return r.json();
}
async function getText(path) {
  if (LOCAL) return "";
  const r = await fetch(`${contentsUrl(path)}?ref=${enc(BRANCH)}`, { cache: "no-store", headers: ghHeaders("application/vnd.github.raw+json") });
  return r.ok ? r.text() : "";
}
async function putText(path, text, message) {
  let sha;
  const cur = await fetch(`${contentsUrl(path)}?ref=${enc(BRANCH)}`, { cache: "no-store", headers: ghHeaders("application/vnd.github+json") });
  if (cur.ok) sha = (await cur.json()).sha;
  const bytes = new TextEncoder().encode(text); let bin = ""; bytes.forEach(b => bin += String.fromCharCode(b));
  const r = await fetch(contentsUrl(path), { method: "PUT", headers: ghHeaders("application/vnd.github+json"), body: JSON.stringify({ message, content: btoa(bin), branch: BRANCH, sha }) });
  if (!r.ok) throw new Error(`Saving failed: HTTP ${r.status}`);
}

// ------------------------------------------------------------------ data
const W = { players: {}, worlds: {}, icons: {}, items: {}, names: {}, monsters: {}, acts: {}, areas: {}, skills: {}, world: {}, uses: {}, cats: {}, feed: [], loaded: false };

async function load() {
  if (!TOKEN) return signIn();
  $("#status").textContent = "Loading…";
  const players = {}, worlds = {}, icons = {}, errors = [];
  let auth = false;
  await Promise.all((CFG.players || []).map(async p => {
    try {
      const [d, w, ic] = await Promise.all([getJson(`data/${p}.json`), getJson(`data/${p}.world.json`), getJson(`data/${p}.icons.json`)]);
      if (d) players[p] = d;
      if (w) worlds[p] = w;
      if (ic) Object.assign(icons, ic);
    } catch (e) { if (e.auth) auth = true; else errors.push(e.message); }
  }));
  if (auth) return signIn("That token can't read the repository (expired, or no access to it?).");
  Object.assign(W, { players, worlds, icons, errors });
  build();
  W.loaded = true;
  const latest = Object.values(players).map(d => d.updated).sort().pop();
  $("#status").textContent = latest ? `Updated ${ago(latest)}` : "No data yet";
  route();
}

function build() {
  const items = {}, names = {}, monsters = {}, acts = {}, areas = {}, skills = {}, world = {}, feed = [];

  // What the game's menus show: merge every player's view. Unlocked by anyone wins.
  for (const [p, wd] of Object.entries(W.worlds)) {
    for (const [id, e] of Object.entries(wd)) {
      const m = world[id] ??= { id, kind: e.kind, skill: e.skill, name: "", category: e.category, unlocked: false, unlockedBy: [], reqs: e.requirements || [], reqMet: {}, data: null };
      m.reqMet[p] = (e.requirements || []).map(r => r.met);
      m.category ??= e.category ?? e.data?.Category?.name ?? e.data?.Location?.name;
      // Names only for things someone has unlocked: locked entries show just their requirement, like the game.
      if (e.unlocked) { m.unlocked = true; m.unlockedBy.push(p); m.data ??= e.data; m.name = e.name; }
      if (!m.reqs.length && e.requirements?.length) m.reqs = e.requirements;
    }
  }

  // What each of us found.
  for (const [p, d] of Object.entries(W.players)) {
    for (const [id, it] of Object.entries(d.items || {})) {
      const m = items[id] ??= { id, name: it.name, description: it.description, sellPrice: it.sellPrice, tags: it.tags || [], details: it.details, by: {}, sources: new Set(), droppedBy: {}, createdBy: {}, usedIn: {} };
      m.by[p] = it; (it.sources || []).forEach(s => m.sources.add(s)); m.details ??= it.details; m.description ??= it.description;
      feed.push({ when: it.firstSeen, p, type: "item", id, name: it.name });
    }
    for (const [id, mo] of Object.entries(d.monsters || {})) {
      const m = monsters[id] ??= { id, name: mo.name, by: {}, drops: {}, areas: new Set(), kills: 0, completed: false };
      m.by[p] = mo; m.kills += mo.kills || 0; m.completed ||= !!mo.completed; (mo.areas || []).forEach(a => m.areas.add(a));
      for (const [iid, q] of Object.entries(mo.drops || {})) m.drops[iid] = (m.drops[iid] || 0) + q;
      if (mo.kills) feed.push({ when: mo.firstSeen, p, type: "monster", id, name: mo.name });
    }
    for (const [k, a] of Object.entries(d.activities || {})) {
      if (a.skill === "Combat") continue;
      const m = acts[k] ??= { id: k, skill: a.skill, name: a.target, by: {}, inputs: {}, outputs: {} };
      m.by[p] = a; Object.assign(m.inputs, a.inputs || {});
      for (const [iid, q] of Object.entries(a.outputs || {})) m.outputs[iid] = (m.outputs[iid] || 0) + q;
      feed.push({ when: a.firstSeen, p, type: "activity", id: k, name: `${a.skill}: ${a.target}` });
    }
    for (const [id, a] of Object.entries(d.areas || {})) {
      (areas[id] ??= { id, name: a.name, by: {} }).by[p] = a;
      feed.push({ when: a.firstSeen, p, type: "area", id, name: a.name });
    }
    for (const [id, s] of Object.entries(d.skills || {})) (skills[s.name] ??= { id, name: s.name, by: {} }).by[p] = s;
  }
  for (const e of Object.values(world)) if (!["Combat", "Quests"].includes(e.skill) && !skills[e.skill]) skills[e.skill] = { id: e.skill, name: e.skill, by: {} };

  // Enforce the visibility rules on everyone's data — older mod versions were looser, and the wiki must never show
  // more than the game would: no off-skill special recipes; upgrades only for items one of us has found.
  const notContent = /^(SacrificialAnvilRewardMode|AstralOfferingsRewardMode|AgilityObstacle|ToolbeltSlot|LoadoutSlot|EquipmentSlot|PrayerSlot|.*NavigationOption)$/;
  for (const [id, e] of Object.entries(world)) {
    if (/^(Other recipes|Artisan ?Action|ArtisanRecipe)$/.test(e.skill) || notContent.test(e.kind) || e.skill === e.kind) { delete world[id]; continue; }
    if (e.kind === "ItemUpgrade" && !(e.data?.RootItems || []).some(r => items[r.$ref])) delete world[id];
  }
  // Skill/system pages only for what is left (no "ArtisanRecipe"-style leftovers from older data).
  for (const s of Object.keys(skills)) if (!Object.keys(skills[s].by).length && !Object.values(world).some(e => e.skill === s)) delete skills[s];

  // Every item reference inside the game data: where items come from and where they are used, with chances.
  const uses = {};
  for (const e of Object.values(world)) {
    // Some game objects have no name of their own (item upgrades...): name them after what they produce.
    if (/^[A-Za-z]+:/.test(e.name)) {
      const out = e.data ? itemRefs(e).find(r => r.role === "gives") : null;
      e.name = out ? `${out.name}${e.kind === "ItemUpgrade" ? " (upgrade)" : ""}` : e.name.split(":")[1].replace(/([a-z])([A-Z])/g, "$1 $2");
    }
    if (!e.data) continue;
    for (const r of itemRefs(e)) {
      names[r.id] ??= r.name;
      (uses[r.id] ??= []).push({ ...r, entry: e.id });
    }
  }
  for (const mo of Object.values(monsters)) for (const [iid, q] of Object.entries(mo.drops)) if (items[iid]) items[iid].droppedBy[mo.id] = q;
  for (const a of Object.values(acts)) {
    for (const iid of Object.keys(a.outputs)) if (items[iid]) items[iid].createdBy[a.id] = a.outputs[iid];
    for (const iid of Object.keys(a.inputs)) if (items[iid]) items[iid].usedIn[a.id] = a.inputs[iid];
  }
  for (const it of Object.values(items)) names[it.id] = it.name;

  // Items the game shows us (in menus we can see) that nobody owns yet: their tooltip data, marked "not found yet".
  // Only items an unlocked menu actually lists count as "seen" (same rule as the mod, applied to everyone's data).
  const shownByMenus = new Set();
  const showsItems = k => /Recipe$/.test(k) || ["HuntingAnimal", "RanchingAnimal", "AgilityCourse", "ShopPurchase", "Quest", "Dungeon", "ItemUpgrade", "FiremakingBonfire", "MagicSpell", "Prayer", "Imbuement"].includes(k);
  (function walkAll() {
    const walk = (v, key) => {
      if (v == null || typeof v !== "object" || /^(BarItem|RareSpecies)$/.test(key)) return;
      if (Array.isArray(v)) return v.forEach(x => walk(x, key));
      if (v.$ref) { if (v.$kind === "Item") shownByMenus.add(v.$ref); return; }
      for (const [k, x] of Object.entries(v)) walk(x, k);
    };
    for (const e of Object.values(world)) if (e.unlocked && showsItems(e.kind)) walk(e.data, "");
  })();
  const seen = {};
  for (const [p, d] of Object.entries(W.players))
    for (const [id, it] of Object.entries(d.seen || {})) {
      if (items[id] || !shownByMenus.has(id)) continue;
      const m = seen[id] ??= { id, name: it.name, description: it.description, sellPrice: it.sellPrice, tags: it.tags || [], details: it.details, seenBy: [], notFound: true, by: {}, sources: new Set(), droppedBy: {}, createdBy: {}, usedIn: {} };
      m.seenBy.push(p); (m.seenAt ??= {})[p] = it.firstSeen; m.details ??= it.details; m.description ??= it.description;
      names[id] ??= it.name;
      feed.push({ when: it.firstSeen, p, type: "seen", id, name: it.name });
    }
  W.seen = seen;

  Object.assign(W, { items, names, monsters, acts, areas, skills, world, uses, feed: feed.sort((a, b) => String(b.when).localeCompare(String(a.when))) });
  markUsed();
  buildCategories();
  buildEffects();
}

// ------------------------------------------------------------------ effects ("+30 Stealth in Thieving" → effect "Stealth in Thieving")
// Every effect line the game shows in tooltips, from items we found and from unlocked game data (pets, obstacles...).
function effectsOf(data) {
  const out = [];
  (function walk(v, dep) {
    if (v == null || typeof v !== "object" || dep > 9) return;
    if (Array.isArray(v)) return v.forEach(x => walk(x, dep + 1));
    if (v.$effects) { v.$effects.forEach(t => out.push(cleanText(t))); return; }
    if (v.$type === "CombatStatValue" && v.Stat?.name && typeof v.Value === "number") { out.push(`${v.Value > 0 ? "+" : ""}${v.Value} ${v.Stat.name}`); return; }
    if (v.$ref || v.$component) return;
    for (const [k, x] of Object.entries(v)) if (!/^(Requirements|DisplayRequirements|Drops|Levels)$/.test(k)) walk(x, dep + 1);
  })(data, 0);
  return [...new Set(out.filter(Boolean))];
}
const effectKey = t => t.replace(/^[^:+\-\d%]{2,40}:\s*(?=[+\-−\d])/, "").replace(/[+\-−]?\s*\d[\d.,]*\s*(%|x|×|s\b|ms\b)?/gi, " ").replace(/\s+/g, " ").replace(/^[\s:,.]+|[\s:,.]+$/g, "").replace(/^(of|by)\s+/i, "").replace(/^./, c => c.toUpperCase());
const effectValue = t => { const m = t.match(/([+\-−]?)\s*(\d[\d.,]*)/); return m ? parseFloat((m[1] === "-" || m[1] === "−" ? "-" : "") + m[2].replace(/,/g, "")) : null; };
function buildEffects() {
  const effects = {};
  const add = (text, src) => {
    const key = effectKey(text); if (!key || key.length < 3) return;
    (effects[key] ??= { name: key, rows: [] }).rows.push({ ...src, text, value: effectValue(text) });
  };
  for (const it of allItemEntries()) { it.effects = effectsOf(it.details?.Capabilities); it.effects.forEach(t => add(t, { type: "item", id: it.id, notFound: !!it.notFound })); }
  for (const e of Object.values(W.world)) {
    if (!e.unlocked || !e.data || e.kind === "Enemy") continue;
    e.effects = effectsOf(e.data);
    e.effects.forEach(t => add(t, { type: "world", id: e.id }));
  }
  W.effects = effects;
}
const effectLink = t => `<a href="#/effect/${enc(effectKey(t))}">${esc(t)}</a>`;

// Unlocked is not the same as used: e.usedBy = players who have actually done it. Evidence, per player:
// a game statistic about this exact thing (animals bought, crops harvested, courses run, studied, trapped...),
// the mod's own activity log, or — for skills without per-recipe statistics — items gained in that skill
// that this spot/recipe produces.
function markUsed() {
  const evidence = {};
  for (const [p, d] of Object.entries(W.players)) {
    const ids = new Set(), gained = {};
    for (const s of Object.values(d.stats || {})) {
      if (!s.values) continue;
      for (const [k, v] of Object.entries(s.values)) if (v > 0) ids.add(k);
      if (/^Gained from /.test(s.name)) for (const [k, v] of Object.entries(s.values)) if (v > 0) (gained[s.skill] ??= new Set()).add(k);
    }
    // What is in use right now counts too: planted plots, land with an enclosure, animals living there.
    for (const pl of d.now?.plots || []) if (pl.cropId) { ids.add(pl.plotId); ids.add(pl.cropId); }
    for (const l of d.now?.ranching || []) { ids.add(l.landId); if (l.enclosureId) ids.add(l.enclosureId); for (const a of l.animals || []) ids.add(a.animalId); }
    evidence[p] = { ids, gained };
  }
  for (const e of Object.values(W.world)) {
    e.usedBy = [];
    if (!e.unlocked) continue;
    const gives = e.data ? itemRefs(e).filter(r => r.role === "gives").map(r => r.id) : [];
    for (const p of e.unlockedBy) {
      const ev = evidence[p];
      const byStat = ev?.ids.has(e.id);
      const byAct = Object.values(W.acts).some(a => a.skill === e.skill && a.name === e.name && a.by[p]);
      const byGain = /Recipe$/.test(e.kind) && gives.some(i => ev?.gained[e.skill]?.has(i));
      if (byStat || byAct || byGain) e.usedBy.push(p);
    }
  }
}
// Status of an unlocked thing per player: solid = used, dashed = unlocked but not used yet.
function statusCell(e) {
  if (!e.unlocked) return reqHtml(e);
  return e.unlockedBy.map(p => e.usedBy?.includes(p) ? who(p) : `<span class="who idle" style="color:${pColor(p)}" title="Unlocked, not used yet">${esc(p)}</span>`).join("");
}
const statusRank = e => !e.unlocked ? 2 : e.usedBy?.length ? 0 : 1;
const STATUS_LABEL = ["In use", "Unlocked — not used yet", "Locked"];
const statusLegend = `<p class="k" style="font-size:13px">${who("player")} = uses it · <span class="who idle">player</span> = unlocked, not used yet · 🔒 = locked (only the requirement is shown, like in game)</p>`;

// Walks one game object and lists every item it mentions, with the role (gives / needs) and the chance.
function itemRefs(entry) {
  const out = [];
  (function walk(v, path, mult, wsum) {
    if (v == null || typeof v !== "object") return;
    if (Array.isArray(v)) {
      const sum = v.reduce((s, x) => s + (x && typeof x.Weight === "number" ? x.Weight : 0), 0);
      v.forEach(x => walk(x, path, mult, sum));
      return;
    }
    if (v.$ref) {
      if (v.$kind === "Item" && !/Bar ?Item|Requirement|Condition|Display/i.test(path)) out.push({ id: v.$ref, name: v.name, path, role: role(path), chance: mult, qty: null });
      return;
    }
    let m = mult;
    if (typeof v.Chance === "number" && v.Chance > 0) m = (m ?? 1) * v.Chance;   // 0: worked out elsewhere, not a real 0%
    if (typeof v.Weight === "number" && wsum) m = (m ?? 1) * v.Weight / wsum;
    const qty = v.MinQuantity != null ? (v.MinQuantity === v.MaxQuantity ? v.MinQuantity : `${v.MinQuantity}–${v.MaxQuantity}`) : v.Quantity;
    for (const [k, x] of Object.entries(v)) {
      if (k.startsWith("$")) continue;
      if (x && x.$ref && x.$kind === "Item" && !/Bar ?Item|Requirement|Condition|Display/i.test(k + path)) {
        out.push({ id: x.$ref, name: x.name, path: `${path}.${k}`, role: role(`${path}.${k}`), chance: m, qty: qty ?? null });
      } else {
        const tc = TABLE_CHANCE[k] && typeof v[TABLE_CHANCE[k]] === "number" ? v[TABLE_CHANCE[k]] : null;
        walk(x, `${path}.${k}`, tc != null ? (m ?? 1) * tc : m, 0);
      }
    }
  })(entry.data, "", null, 0);
  return out;
}
// Tables whose chance sits next to them (same as ItemRefs.TableChance in the mod).
const TABLE_CHANCE = { CommonDropTable: "BaseCommonLootChance", RareDropTable: "BaseRareLootChance", RandomProducts: "FishChance" };
const role = path => /Ingredient|Cost|Input|Consum|Seed|Fuel|Log$|Bait|Feed|Food/i.test(path) ? "needs" : "gives";

// ------------------------------------------------------------------ categories
// Categories come from the game's own data about each item, not from guessed keywords:
//   item kind (its capabilities), equipment / toolbelt slot, skills that make or use it, and every bonus it gives.
// The keyword rules in config.js are only an optional extra group ("Custom").
const KIND_NAMES = { Equipment: "Equipment", Weapon: "Weapons", Food: "Food", Toolbelt: "Toolbelt items", Openable: "Openable (chests, boxes)", Bury: "Buryable (bones)", FishingBait: "Fishing bait", Compost: "Compost", HuntingTrap: "Hunting traps" };
function allItemEntries() { return [...Object.values(W.items), ...Object.values(W.seen || {})]; }
function buildCategories() {
  const cats = {};
  const add = (c, id, group) => { (cats[c] ??= { name: c, group, items: new Set() }).items.add(id); };
  for (const it of allItemEntries()) {
    it.cats = new Set();
    const tag = (c, g) => { it.cats.add(c); add(c, it.id, g); };
    for (const c of it.details?.Capabilities || []) {
      const t = (typeof c === "string" ? c : c?.$type || "").replace(/Capability$/, "");
      if (t) tag(KIND_NAMES[t] || human(t), "Item kinds");
      if (c?.Type?.name && /^(Equipment|Weapon)/.test(c.$type)) tag(`${c.Type.name} slot`, c.$type.startsWith("Weapon") ? "Weapon types" : "Equipment slots");
      if (c?.FitsInSlot?.name) tag(`${c.FitsInSlot.name}`, "Toolbelt slots");
    }
    for (const t of it.details?.BankTags || []) {
      const s = t.BankTag?.name; if (!s) continue;
      if (t.IsProduct) tag(`From ${s}`, "Comes from");
      if (t.IsIngredient) tag(`Used in ${s}`, "Used in");
    }
    const hay = haystack(it);
    for (const r of CFG.categories || []) { try { if (new RegExp(r.match, "i").test(hay)) tag(r.name, "Custom"); } catch {} }
  }
  W.cats = cats;
}
function haystack(it) {
  const parts = [it.name, ...it.tags];
  (function walk(v, key, d) {
    if (v == null || d > 6) return;
    if (Array.isArray(v)) return v.forEach(x => walk(x, key, d + 1));
    if (typeof v === "object") {
      if (v.$ref) { parts.push(`${key} ${v.name || v.$ref}`); return; }
      for (const [k, x] of Object.entries(v)) { if (k === "$type") parts.push(x); else { parts.push(k); walk(x, k, d + 1); } }
      return;
    }
    if (typeof v === "string" && v.length < 60) parts.push(`${key} ${v}`);
  })(it.details, "", 0);
  return parts.join(" \n");
}
function capabilityNames(details) {
  const out = new Set();
  for (const c of details?.Capabilities || []) {
    const t = typeof c === "string" ? c : c?.$type;
    if (t && /Capability$/.test(t)) out.add(t.replace(/Capability$/, ""));
  }
  return [...out];
}
function refNamesAt(v, keyRe, d = 0, out = []) {
  if (v == null || typeof v !== "object" || d > 4) return out;
  if (Array.isArray(v)) { v.forEach(x => refNamesAt(x, keyRe, d + 1, out)); return out; }
  for (const [k, x] of Object.entries(v)) {
    if (keyRe.test(k) && x?.$ref && x.name) out.push(x.name);
    else refNamesAt(x, keyRe, d + 1, out);
  }
  return [...new Set(out)];
}

// ------------------------------------------------------------------ links
const found = id => !!W.items[id];
const icon = id => W.icons[id] ? `<img class="ic" alt="" src="${W.icons[id]}">` : `<span class="ph">?</span>`;
function itemLink(id, opts = {}) {
  if (found(id)) return `<a href="#/item/${enc(id)}">${icon(id)}${esc(W.items[id].name)}</a>`;
  if (opts.mask) return `<span class="undisc" title="Nobody has received this drop yet">???</span>`;
  const n = W.names[id] || id.split(":")[1];
  return `<a class="notfound" href="#/item/${enc(id)}" title="Nobody has found this yet">${icon(id)}${esc(n)}</a>`;
}
const monsterName = id => W.monsters[id]?.name || W.world[id]?.name || "???";
const monsterVisible = id => !!(W.monsters[id] || W.visibleEnemies?.has(id));
const monsterLink = id => monsterVisible(id) ? `<a href="#/monster/${enc(id)}">${esc(monsterName(id))}</a>` : `<span class="undisc" title="Not seen yet">???</span>`;
const entryLink = (id, label) => {
  const e = W.world[id]; if (!e) return esc(label || id);
  if (e.kind === "Enemy") return monsterLink(id);
  if (!e.unlocked) return `<span class="lock">🔒 Locked</span>`;   // the game shows no name for these
  return `<a href="#/w/${enc(id)}">${esc(label || e.name)}</a>`;
};
const actLink = (id, label) => { const a = W.acts[id]; const w = a && worldFor(a); if (w) return entryLink(w.id, label || `${a.skill}: ${a.name}`); return a ? `<a href="#/activity/${enc(id)}">${esc(label || `${a.skill}: ${a.name}`)}</a>` : esc(label || id); };
const skillLink = n => `<a href="#/skill/${enc(n)}">${esc(n)}</a>`;
const catLink = c => `<a href="#/category/${enc(c)}">${esc(c)}</a>`;
const worldFor = a => Object.values(W.world).find(e => e.skill === a.skill && e.name === a.name);

function refLink(r) {
  const id = r.$ref;
  if (r.$kind === "Item") return itemLink(id);
  if (r.$kind === "Enemy") return monsterLink(id);
  // Ids are only unique per kind ("MelvorBase:Normal" is a damage type and a bonfire): link same-kind entries only.
  if (W.world[id] && W.world[id].kind === r.$kind && !NOISE_KINDS.has(W.world[id].kind)) return entryLink(id);
  return esc(r.name || id.split(":")[1]);
}

function reqHtml(e, player) {
  if (!e.reqs?.length) return "";
  return e.reqs.map((r, i) => {
    const met = player ? e.reqMet[player]?.[i] : Object.values(e.reqMet).some(m => m?.[i]);
    return `<span class="req ${met ? "met" : ""}" title="${met ? "Met" : "Not met yet"}">${esc(cleanText(r.text))}</span>`;
  }).join(" ");
}
const levelOf = e => { const r = (e.reqs || []).find(r => r.type === "LevelCondition"); return r?.data?.Level ?? null; };

// Generic rendering of game data. Item references respect the spoiler rules.
function val(v, d = 0, key = "") {
  if (v == null) return "";
  if (typeof v === "number") return /Interval$/.test(key) && v > 50 ? secs(v) : /Chance$/.test(key) && v <= 1 ? pct(v) : Number.isInteger(v) ? fmt(v) : String(+v.toFixed(3));
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (typeof v === "string") return esc(cleanText(v).replace(/Capability$/, ""));
  if (Array.isArray(v)) {
    if (!v.length) return "";
    if (v.every(x => x == null || typeof x !== "object" || x.$ref)) return v.map(x => val(x, d + 1, key)).join(", ");
    return `<ul class="props">${v.map(x => `<li>${val(x, d + 1, key)}</li>`).join("")}</ul>`;
  }
  if (v.$ref) return refLink(v);
  if (v.$effects) return `<ul class="props">${v.$effects.map(t => `<li>${esc(cleanText(t))}</li>`).join("")}</ul>`;
  if (v.$component) return esc(v.skill || "");
  if (v.$text) return esc(cleanText(v.$text));
  const entries = Object.entries(v).filter(([k, x]) => !k.startsWith("$") && x !== "" && x != null && !(Array.isArray(x) && !x.length));
  const type = v.$type ? `<span class="k">${esc(human(v.$type.replace(/Capability$|Condition$/, "")))}</span>` : "";
  if (!entries.length) return type;
  if (d > 4) return type || "…";
  return `${type}<ul class="props">${entries.map(([k, x]) => `<li><span class="k">${esc(human(k))}:</span> ${val(x, d + 1, k)}</li>`).join("")}</ul>`;
}
const primitiveRows = (data, skip = []) => Object.entries(data || {}).filter(([k, x]) => !skip.includes(k) && (typeof x === "number" || typeof x === "boolean" || (typeof x === "string" && x.length < 80) || x?.$ref))
  .map(([k, x]) => `<tr><th>${esc(human(k))}</th><td>${val(x, 0, k)}</td></tr>`).join("");
const rawBox = o => o ? `<details class="raw"><summary>All game data</summary>${val(o)}</details>` : "";
const foundBy = by => Object.entries(by).sort((a, b) => String(a[1].firstSeen).localeCompare(String(b[1].firstSeen))).map(([p, x]) => `${who(p)} <span class="k">${date(x.firstSeen)}</span>`).join(" ");
// ------------------------------------------------------------------ the game's lifetime statistics, per player
// d.stats[statId] = { name, skill, values: { thingId: n } } or { name, skill, value: n } — from each player's mod.
const statPlayers = () => (CFG.players || []).filter(p => W.players[p]);
const isTime = name => /\bTime\b|Playtime|Spent Alive/i.test(name);
const NOT_A_STAT = /Creation Date|Character Age/i;
function fmtStat(name, v) {
  if (v == null) return "<span class='k'>—</span>";
  if (isTime(name)) { const h = v / 3600000; return h >= 1 ? `${h >= 100 ? fmt(Math.round(h)) : h.toFixed(1)} h` : `${Math.round(v / 60000)} min`; }
  return fmt(Math.round(v * 100) / 100);
}
// Every per-thing statistic that mentions this id (a monster, an item, a spot...), one column per player.
function statTableFor(id, title = "Stats") {
  const ps = statPlayers(), rows = {};
  for (const p of ps) for (const [sid, s] of Object.entries(W.players[p].stats || {})) {
    if (!s.values || s.values[id] == null || NOT_A_STAT.test(s.name)) continue;
    (rows[sid] ??= { name: s.name, skill: s.skill, by: {} }).by[p] = s.values[id];
  }
  const list = Object.values(rows).sort((a, b) => a.skill.localeCompare(b.skill) || a.name.localeCompare(b.name));
  if (!list.length) return "";
  return `<h2>${esc(title)}</h2><table class="wt sortable"><tr><th>Statistic</th><th>Skill</th>${ps.map(p => `<th class="n">${who(p)}</th>`).join("")}</tr>${list.map(r => {
    const best = Math.max(...ps.map(p => r.by[p] ?? -Infinity));
    return `<tr><td>${esc(r.name)}</td><td class="k">${esc(r.skill)}</td>${ps.map(p => `<td class="n" ${r.by[p] === best && ps.length > 1 ? "style='font-weight:700'" : ""}>${r.by[p] == null ? "<span class='k'>—</span>" : fmtStat(r.name, r.by[p])}</td>`).join("")}</tr>`;
  }).join("")}</table><p class="k" style="font-size:13px">Lifetime numbers from the game's own statistics. — = not done yet.</p>`;
}
// Single-number statistics of one skill/system (or all), compared across players.
function statTotals(skill, title = "Stats") {
  const ps = statPlayers(), rows = {};
  for (const p of ps) for (const [sid, s] of Object.entries(W.players[p].stats || {})) {
    if (s.value == null || NOT_A_STAT.test(s.name) || (skill && s.skill !== skill)) continue;
    (rows[sid] ??= { name: s.name, skill: s.skill, by: {} }).by[p] = s.value;
  }
  const list = Object.values(rows).filter(r => !/Time Spent Online/.test(r.name)).sort((a, b) => a.skill.localeCompare(b.skill) || a.name.localeCompare(b.name));
  if (!list.length) return "";
  return `<h2>${esc(title)}</h2><table class="wt sortable"><tr><th>Statistic</th>${skill ? "" : "<th>Skill</th>"}${ps.map(p => `<th class="n">${who(p)}</th>`).join("")}</tr>${list.map(r => {
    const best = Math.max(...ps.map(p => r.by[p] ?? -Infinity));
    return `<tr><td>${esc(r.name)}</td>${skill ? "" : `<td class="k">${esc(r.skill)}</td>`}${ps.map(p => `<td class="n" ${r.by[p] === best && ps.length > 1 ? "style='font-weight:700'" : ""}>${fmtStat(r.name, r.by[p])}</td>`).join("")}</tr>`;
  }).join("")}</table>`;
}
const statValue = (p, re, skill) => { for (const s of Object.values(W.players[p]?.stats || {})) if (s.value != null && re.test(s.name) && (!skill || s.skill === skill)) return s.value; return null; };

// ------------------------------------------------------------------ who discovered what
// Items: found (in the bank, with date) or spotted (listed in a menu the player has unlocked, with date and where).
function discovery(id) {
  const rows = [], it = W.items[id], s = W.seen?.[id];
  if (it) for (const [p, x] of Object.entries(it.by)) rows.push({ p, how: "found", when: x.firstSeen, held: x.maxHeld });
  if (s) for (const p of s.seenBy) rows.push({ p, how: "spotted", when: s.seenAt?.[p], where: spottedWhere(id, p) });
  return rows.sort((a, b) => (a.how === b.how ? 0 : a.how === "found" ? -1 : 1) || String(a.when || "").localeCompare(String(b.when || "")));
}
const spottedWhere = (id, p) => [...new Set((W.uses[id] || []).filter(u => W.world[u.entry]?.unlockedBy.includes(p)).map(u => u.entry))];
function whoShort(id) {
  const d = discovery(id);
  if (!d.length) return "<span class='k'>—</span>";
  const f = d.filter(x => x.how === "found");
  return f.length ? `<span class="k">found by</span> ${f.map(x => who(x.p)).join("")}` : `<span class="k">spotted by</span> ${d.map(x => who(x.p)).join("")}`;
}
// Monsters: fought (kills or Completion Log), or visible in an area/dungeon the player has unlocked.
// A player's lifetime number for one monster from the game's statistics ("Times Killed", "Times Encountered"...).
const monsterStat = (p, id, name) => { for (const s of Object.values(W.players[p]?.stats || {})) if (s.name === name && s.values?.[id] != null) return s.values[id]; return null; };
// Kills like the game counts them: the lifetime number; 0 if fought but never killed; null if never fought.
function monsterKills(p, id) {
  const k = monsterStat(p, id, "Times Killed");
  if (k != null) return k;
  if (monsterStat(p, id, "Times Encountered") || W.monsters[id]?.by[p]?.kills) return W.monsters[id]?.by[p]?.kills || 0;
  return null;
}
function monsterDiscovery(id) {
  const rows = [], m = W.monsters[id], fought = new Set();
  for (const p of statPlayers()) {
    const kills = monsterKills(p, id), x = m?.by[p];
    if (kills == null && !x?.completed) continue;
    fought.add(p);
    const met = monsterStat(p, id, "Times Encountered");
    rows.push({ p, how: kills ? "Killed it" : "Fought it", kills: kills ?? 0, where: [met ? `encountered ${fmt(met)}×` : "", x?.completed && !kills ? "killed before tracking" : ""].filter(Boolean).join(" · ") });
  }
  const areas = Object.values(W.world).filter(a => a.unlocked && ["CombatArea", "Dungeon"].includes(a.kind) && JSON.stringify(a.data || {}).includes(`"$ref":"${id}"`));
  for (const p of new Set(areas.flatMap(a => a.unlockedBy))) if (!fought.has(p))
    rows.push({ p, how: "Can see it", kills: null, where: `in ${areas.filter(a => a.unlockedBy.includes(p)).map(a => entryLink(a.id)).join(", ")}` });
  return rows;
}
function monsterWho(id) {
  const d = monsterDiscovery(id), f = d.filter(x => x.how !== "Can see it");
  if (!d.length) return "<span class='k'>—</span>";
  return f.length ? `<span class="k">fought by</span> ${f.map(x => who(x.p)).join("")}` : `<span class="k">seen by</span> ${d.map(x => who(x.p)).join("")}`;
}
const unlockedShort = e => e?.unlockedBy?.length ? `<span class="k">unlocked by</span> ${e.unlockedBy.map(who).join("")}` : "";
function discoveryTable(id) {
  const d = discovery(id);
  if (!d.length) return "";
  return `<h2>Discovered by</h2><table class="wt"><tr><th>Player</th><th>How</th><th>When</th><th>Details</th></tr>${d.map(x => `<tr><td>${who(x.p)}</td><td>${x.how === "found" ? "Found it" : "Spotted it in a menu"}</td><td>${x.when ? date(x.when) : x.how === "found" ? "before tracking" : ""}</td><td>${x.how === "found" ? `most held ${fmt(x.held)}` : x.where.length ? `in ${x.where.map(w => entryLink(w)).join(", ")}` : ""}</td></tr>`).join("")}</table>`;
}

const qtyChance = r => `${r.qty != null && r.qty !== 1 ? `×${esc(r.qty)} ` : ""}${r.chance != null ? `<span class="k">${pct(r.chance)}</span>` : ""}`;

// ------------------------------------------------------------------ routing
const PAGES = {
  "": mainPage, item: itemPage, monster: monsterPage, w: entryPage, activity: activityPage, area: oldAreaPage, skill: skillPage,
  category: categoryPage, categories: categoriesPage, items: () => listPage("All items", Object.keys(W.items), "Every item one of us has found."),
  monsters: monstersPage, skills: skillsPage, areas: areasPage, quests: questsPage, light: lightPage, recent: recentPage,
  players: playersPage, search: searchPage, effects: effectsPage, effect: effectPage,
};
function route() {
  if (!W.loaded) return;
  W.visibleEnemies = visibleEnemies();
  const [, kind = "", ...rest] = location.hash.replace(/^#/, "").split("/");
  const arg = decodeURIComponent(rest.join("/"));
  let html;
  try { html = (PAGES[kind] || notFound)(arg); } catch (e) { console.error(e); html = header("Something went wrong") + `<pre>${esc(e.stack || e)}</pre>`; }
  $("#page").innerHTML = (W.errors?.length ? W.errors.map(e => `<div class="msg">${esc(e)}</div>`).join("") : "") + html;
  sidebar(kind, arg);
  $("#side").classList.remove("open");
  window.scrollTo(0, 0);
  document.querySelectorAll("table.sortable").forEach(sortable);
  const notes = $("#notes"); if (notes) loadNotes(notes.dataset.key);
  const title = $("#page h1")?.textContent, site = CFG.title || "Wiki";
  document.title = title && title !== site ? `${title} – ${site}` : site;
}
window.addEventListener("hashchange", route);
const header = (title, tagline) => `<h1>${title}</h1>${tagline ? `<p class="tagline">${tagline}</p>` : ""}`;
const notFound = () => header("Page not found") + `<p>That page doesn't exist — maybe nobody has discovered it yet. <a href="#/">Main page</a></p>`;

// Monsters the game would show us: fought, completed, or living in an area/dungeon one of us has unlocked.
function visibleEnemies() {
  const s = new Set(Object.keys(W.monsters));
  for (const e of Object.values(W.world)) {
    if (!e.unlocked || !["CombatArea", "Dungeon"].includes(e.kind)) continue;
    JSON.stringify(e.data).replace(/"\$ref":"([^"]+)","name":"[^"]*","\$kind":"Enemy"/g, (_, id) => s.add(id));
  }
  return s;
}

// ------------------------------------------------------------------ pages
function mainPage() {
  const n = o => Object.keys(o).length;
  const groups = {};
  for (const c of Object.values(W.cats)) if (!["Comes from", "Used in", "Custom"].includes(c.group)) (groups[c.group] ??= []).push(c);
  const order = ["Item kinds", "Equipment slots", "Weapon types", "Toolbelt slots"];
  const unlocked = Object.values(W.world).filter(e => e.unlocked && !NOISE_KINDS.has(e.kind)).length;
  return header(esc(CFG.title || "Melvor Tracker"), `A wiki of everything <b>we</b> have discovered — written automatically while we play.`) + `
  <div class="stats"><div><b>${n(W.items)}</b><span>items found</span></div><div><b>${W.visibleEnemies.size}</b><span>monsters seen</span></div><div><b>${unlocked}</b><span>spots &amp; recipes unlocked</span></div><div><b>${Object.values(W.world).filter(e => e.kind === "Quest").length}</b><span>quests known</span></div><div><b>${Object.keys(W.players).length}</b><span>players reporting</span></div></div>
  ${groupOverview()}
  ${newDiscoveries()}
  <h2>Browse</h2>
  <div class="portal">
    <section><h3>Skills</h3><ul>${Object.keys(W.skills).sort().map(s => `<li>${skillLink(s)}</li>`).join("") || "<li class='empty'>none yet</li>"}</ul></section>
    <section><h3>Combat</h3><ul><li><a href="#/monsters">Monsters</a></li><li><a href="#/areas">Areas &amp; dungeons</a></li><li><a href="#/light">Darkness &amp; light</a></li><li><a href="#/quests">Quests</a></li></ul></section>
    ${Object.entries(groups).sort((a, b) => (order.indexOf(a[0]) + 99) % 99 - (order.indexOf(b[0]) + 99) % 99).map(([g, cs]) => `<section><h3>${esc(g)}</h3><ul>${cs.sort((a, b) => a.name.localeCompare(b.name)).map(c => `<li>${catLink(c.name)} <span class="k">(${c.items.size})</span></li>`).join("")}</ul></section>`).join("")}
  </div>`;
}

// ------------------------------------------------------------------ right now (from each player's mod)
const nowAsOf = d => d?.updated ? `<span class="k">as of ${ago(d.updated)}</span>` : "";
const PLOT_STATE = { Growing: "growing", Grown: "ready to harvest", Regrowing: "regrowing", Empty: "empty", ProvidingBonuses: "giving bonuses", Locked: "locked" };
function nowLink(id, name) { return id && W.world[id]?.unlocked ? entryLink(id, name) : esc(name || ""); }
// How long an action has run: up to now while the player's mod is still pushing, else up to its last upload
// (the game was probably closed then).
function nowSinceHtml(d, a) {
  if (!a.since) return "";
  const last = d.updated ? new Date(d.updated) : null;
  const end = !last || Date.now() - last < 10 * 60000 ? Date.now() : last;
  return ` <span class="k" title="since ${esc(new Date(a.since).toLocaleString())}">· for ${dur(end - new Date(a.since))}</span>`;
}
function nowActionsHtml(d) {
  const acts = d?.now?.actions || [];
  return acts.length ? acts.map(a => `<b>${W.skills[a.skill] ? skillLink(a.skill) : esc(a.skill)}</b>${a.target ? ` — ${nowLink(a.targetId, a.target)}` : ""}${nowSinceHtml(d, a)}`).join(", ") : "<span class='k'>idle</span>";
}
function nowFarmingSummary(d) {
  const plots = d?.now?.plots || []; if (!plots.length) return "";
  const by = {}; plots.forEach(p => by[p.state] = (by[p.state] || 0) + 1);
  return `Farming: ${Object.entries(by).filter(([s]) => s !== "Empty").map(([s, n]) => `${n} ${PLOT_STATE[s] || s.toLowerCase()}`).join(", ") || "all plots empty"}`;
}
function nowRanchingSummary(d) {
  const lands = d?.now?.ranching || []; if (!lands.length) return "";
  const n = lands.reduce((t, l) => t + (l.animals || []).reduce((s, a) => s + a.count, 0), 0);
  return `Ranching: ${n} animals on ${lands.length} land${lands.length === 1 ? "" : "s"}`;
}
// "Right now" on the Farming / Ranching pages: what each player has on every plot or piece of land.
function nowSection(skill) {
  const ps = statPlayers().filter(p => W.players[p].now);
  if (skill === "Farming") {
    const rows = ps.flatMap(p => (W.players[p].now.plots || []).map(pl => ({ p, pl })));
    if (!rows.length) return "";
    const plots = [...new Map(rows.map(r => [r.pl.plotId, r.pl.plot])).entries()];
    return `<h2 style="clear:both">Right now</h2><table class="wt"><tr><th>Plot</th>${ps.map(p => `<th>${who(p)} ${nowAsOf(W.players[p])}</th>`).join("")}</tr>${plots.map(([id, name]) => `<tr><td>${nowLink(id, name)}</td>${ps.map(p => {
      const pl = (W.players[p].now.plots || []).find(x => x.plotId === id);
      if (!pl) return `<td class="k">—</td>`;
      if (!pl.crop) return `<td class="k">${PLOT_STATE[pl.state] || pl.state}</td>`;
      return `<td>${nowLink(pl.cropId, pl.crop)} <span class="k">· ${PLOT_STATE[pl.state] || pl.state}${pl.watered ? " · watered" : ""}${pl.compostId ? ` · ${esc(W.names[pl.compostId] || pl.compostId.split(":")[1])}` : ""}</span></td>`;
    }).join("")}</tr>`).join("")}</table>`;
  }
  if (skill === "Ranching") {
    const any = ps.some(p => (W.players[p].now.ranching || []).length);
    if (!any) return "";
    return `<h2 style="clear:both">Right now</h2>${ps.map(p => {
      const lands = W.players[p].now.ranching || [];
      return `<h3>${who(p)} ${nowAsOf(W.players[p])}</h3>${lands.length ? `<table class="wt"><tr><th>Land</th><th>Enclosure</th><th>Animals</th></tr>${lands.map(l => `<tr><td>${nowLink(l.landId, l.land)}</td><td>${l.enclosure ? nowLink(l.enclosureId, l.enclosure) : "<span class='k'>none built</span>"}</td><td>${(l.animals || []).map(a => `${fmt(a.count)}× ${nowLink(a.animalId, a.animal)}${a.variant ? ` <span class="k">(${esc(a.variant)})</span>` : ""}`).join(", ") || "<span class='k'>empty</span>"}</td></tr>`).join("")}</table>` : `<p class="empty">No land bought yet.</p>`}`;
    }).join("")}`;
  }
  return "";
}

// ------------------------------------------------------------------ main page: the group and what's new
function groupOverview() {
  const ps = statPlayers();
  if (!ps.length) return "";
  const card = p => {
    const d = W.players[p];
    const lvl = statValue(p, /^Total Skill Level$/) ?? Object.values(d.skills || {}).reduce((t, s) => t + s.level, 0);
    const kills = statValue(p, /^Total Enemies Killed$/);
    const play = statValue(p, /^Total Playtime$/);
    const comp = d.completion?.ItemCompletion;
    const found = Object.keys(d.items || {}).length;
    return `<div class="pcard" style="--pc:${pColor(p)}"><div class="ph-row">${who(p)}<span class="k">${esc(d.character || "")}</span><span class="k" style="margin-left:auto">${ago(d.updated)}</span></div>
      <div class="pnow"><span class="k">Doing right now</span><div>${d.now ? nowActionsHtml(d) : "<span class='k'>unknown (older mod version)</span>"}</div>${[nowFarmingSummary(d), nowRanchingSummary(d)].filter(Boolean).map(s => `<div class="k">${s}</div>`).join("")}</div>
      <div class="pgrid"><div><b>${fmt(lvl)}</b><span>total level</span></div><div><b>${fmt(found)}</b><span>items found</span></div><div><b>${kills != null ? fmt(kills) : "—"}</b><span>monsters killed</span></div><div title="The game's own Total Playtime: time since the character was created, including offline progress — not the same as Steam's playtime"><b>${play != null ? fmtStat("Playtime", play) : "—"}</b><span>in-game time (incl. offline)</span></div></div>
      ${comp != null ? `<div class="k" style="font-size:12px;margin-top:6px">Item completion ${pct(comp)}</div><div class="bar"><i style="width:${comp * 100}%;background:${pColor(p)}"></i></div>` : ""}</div>`;
  };
  return `<h2>The group</h2><div class="pcards">${ps.map(card).join("")}</div>${loadoutsOverview(ps)}`;
}

// ------------------------------------------------------------------ main page: combat loadouts (mod 0.7.0+)
// Each player's unlocked loadouts, laid out like the game's equipment grid. Page buttons switch between loadouts.
const loSel = {};   // player → index of the loadout shown (survives a refresh)
function gearTile(s) {
  const pos = `grid-column:${s.x + 1};grid-row:${s.y + 1}`;
  if (s.locked) return `<span class="gt locked" style="${pos}" title="Locked">🔒</span>`;
  if (!s.itemId) return `<span class="gt empty" style="${pos}" title="${esc(s.slot)}: empty"></span>`;
  const name = W.items[s.itemId]?.name || s.item || W.names[s.itemId] || s.itemId;
  const pic = W.icons[s.itemId] ? `<img alt="" src="${W.icons[s.itemId]}">` : `<b>${esc(name[0] || "?")}</b>`;
  // Quantity -1: the slot is taken up by an item in another slot (a 2H weapon fills the offhand too).
  const taken = s.quantity < 0;
  return `<a class="gt${taken ? " taken" : ""}" style="${pos}" href="#/item/${enc(s.itemId)}" title="${esc(s.slot)}: ${esc(name)}${taken ? " (takes up this slot too)" : ""}">${pic}${s.quantity > 1 ? `<i>${fmt(s.quantity)}</i>` : ""}</a>`;
}
function gearGrid(slots, cls) {
  if (!slots?.length) return "";
  const cols = Math.max(...slots.map(s => s.x)) + 1;
  return `<div class="ggrid ${cls}" style="grid-template-columns:repeat(${cols},44px)">${slots.map(gearTile).join("")}</div>`;
}
function loadoutsOverview(ps) {
  const withData = ps.filter(p => W.players[p].loadouts?.list?.length);
  if (!withData.length) return "";
  const card = p => {
    const lo = W.players[p].loadouts, list = lo.list;
    const cur = Math.max(0, list.findIndex(l => l.id === lo.current));
    const sel = loSel[p] != null && loSel[p] < list.length ? loSel[p] : cur;
    const pager = list.length > 1 ? `<div class="lpager" role="tablist">${list.map((l, i) => `<button class="lpage${i === sel ? " on" : ""}" data-lo="${esc(p)}" data-i="${i}" role="tab" aria-selected="${i === sel}" title="${esc(l.name)}${i === cur ? " (in use)" : ""}">${i + 1}${i === cur ? "<span class='inuse'></span>" : ""}</button>`).join("")}</div>` : "";
    const pages = list.map((l, i) => `<div class="lpane" ${i === sel ? "" : "hidden"}>
        <div class="lname">${esc(l.name)}${i === cur ? ` <span class="pill">in use</span>` : ""}</div>
        ${gearGrid(l.equipment, "eq")}
        ${l.toolbelt?.length ? `<div class="lsub">Toolbelt</div>${gearGrid(l.toolbelt, "tb")}` : ""}
      </div>`).join("");
    return `<div class="pcard lcard" style="--pc:${pColor(p)}"><div class="ph-row">${who(p)}<span class="k">${esc(W.players[p].character || "")}</span>${pager}</div>${pages}</div>`;
  };
  const missing = ps.filter(p => !withData.includes(p));
  return `<h2>Combat loadouts</h2><div class="pcards">${withData.map(card).join("")}</div>${missing.length ? `<p class="tagline">${missing.map(who).join(" ")} — not shared yet: update the tracker in game (F4 → Settings → Updates).</p>` : ""}`;
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-lo]"); if (!b) return;
  const i = +b.dataset.i;
  loSel[b.dataset.lo] = i;
  const card = b.closest(".lcard");
  card.querySelectorAll("[data-lo]").forEach(x => { const on = +x.dataset.i === i; x.classList.toggle("on", on); x.setAttribute("aria-selected", on); });
  card.querySelectorAll(".lpane").forEach((pane, k) => pane.hidden = k !== i);
});

// What kind of thing a discovery is, for the "New discoveries" section.
function discoveryGroup(f) {
  if (f.type === "monster") return "Monsters";
  if (f.type === "activity" || f.type === "area") return "Places & activities";
  const it = W.items[f.id] || W.seen?.[f.id];
  const caps = (it?.details?.Capabilities || []).map(c => typeof c === "string" ? c : c?.$type || "");
  const slot = (it?.details?.Capabilities || []).map(c => c?.FitsInSlot?.name || "").join(" ");
  if (caps.some(c => /^(Weapon|Equipment)Capability/.test(c))) return "Weapons & armour";
  if (/Potion/.test(slot)) return "Potions";
  if (caps.some(c => /^ToolbeltCapability/.test(c))) return "Tools & toolbelt";
  if (caps.some(c => /^FoodCapability/.test(c))) return "Food";
  if (caps.some(c => /^OpenableCapability/.test(c))) return "Chests & loot";
  return "Resources & materials";
}
const GROUP_ORDER = ["Weapons & armour", "Tools & toolbelt", "Potions", "Food", "Chests & loot", "Resources & materials", "Monsters", "Places & activities"];
const GROUP_ICON = { "Weapons & armour": "⚔", "Tools & toolbelt": "🧰", "Potions": "⚗", "Food": "🍖", "Chests & loot": "🎁", "Resources & materials": "⛏", "Monsters": "👹", "Places & activities": "🗺" };

function newDiscoveries() {
  // The last 7 days; if it has been quiet, the latest 60 discoveries.
  const week = Date.now() - 7 * 86400000;
  let recent = W.feed.filter(f => new Date(f.when) >= week), latest = false;
  if (recent.length < 10) { recent = W.feed.slice(0, 60); latest = true; }
  const found = recent.filter(f => f.type !== "seen"), spotted = recent.filter(f => f.type === "seen");
  const groups = {};
  for (const f of found) (groups[discoveryGroup(f)] ??= []).push(f);
  const chip = f => {
    const link = f.type === "item" || f.type === "seen" ? itemLink(f.id) : f.type === "monster" ? monsterLink(f.id) : f.type === "activity" ? actLink(f.id) : esc(f.name);
    return `<li>${link}<span class="meta">${who(f.p)} ${ago(f.when)}</span></li>`;
  };
  const card = (title, list, icon) => {
    // One line per thing (first discoverer), newest first.
    const uniq = [...new Map(list.map(f => [f.type + f.id, f])).values()];
    return `<section class="dcard"><h3><span class="di">${icon}</span>${esc(title)} <span class="k">${uniq.length}</span></h3><ul>${uniq.slice(0, 8).map(chip).join("")}</ul>${uniq.length > 8 ? `<a class="more" href="#/recent">+${uniq.length - 8} more</a>` : ""}</section>`;
  };
  const cards = GROUP_ORDER.filter(g => groups[g]?.length).map(g => card(g, groups[g], GROUP_ICON[g]));
  if (spotted.length) cards.push(card("Spotted, not found yet", spotted, "👁"));
  return `<h2>New discoveries</h2><p class="tagline">${latest ? "The latest finds" : "Found in the last 7 days"}, by kind. <a href="#/recent">All recent changes →</a></p>${cards.length ? `<div class="dgrid">${cards.join("")}</div>` : `<p class="empty">Nothing yet — play a bit, the mod uploads every few minutes.</p>`}`;
}

function feedList(list) {
  const verb = { item: "found", seen: "spotted", monster: "fought", activity: "started", area: "entered" };
  if (!list.length) return `<p class="empty">Nothing yet — play a bit, the mod pushes every few minutes.</p>`;
  return `<ul class="feed">${list.map(f => `<li>${who(f.p)} ${verb[f.type]} ${f.type === "item" || f.type === "seen" ? itemLink(f.id) : f.type === "monster" ? monsterLink(f.id) : f.type === "activity" ? actLink(f.id) : esc(f.name)}<span class="t">${ago(f.when)}</span></li>`).join("")}</ul>`;
}

function itemPage(id) {
  const found = W.items[id], it = found || W.seen?.[id];
  const name = it?.name || W.names[id];
  if (!name) return notFound();
  const uses = W.uses[id] || [];
  const gives = uses.filter(u => u.role === "gives" && !(W.world[u.entry]?.kind === "Enemy" && !found));
  const needs = uses.filter(u => u.role === "needs");
  const d = it?.details || {};
  const drops = Object.entries(it?.droppedBy || {}).sort((a, b) => b[1] - a[1]);
  const sources = [...(it?.sources || [])];
  const caps = (d.Capabilities || []).filter(c => typeof c === "object");
  return `<div class="tabs"><span>Item</span></div>` + header(`${esc(name)}${found ? "" : ` <span class="pill">not found yet</span>`}`) + `
  <table class="infobox"><caption>${esc(name)}</caption>
    <tr><td colspan="2" class="pic">${W.icons[id] ? `<img alt="" src="${W.icons[id]}">` : "<span class='empty'>no picture yet</span>"}</td></tr>
    ${it?.description ? `<tr><td colspan="2"><i>${esc(it.description)}</i></td></tr>` : ""}
    ${it?.sellPrice ? `<tr><th>Sells for</th><td>${fmt(it.sellPrice)} GP</td></tr>` : ""}
    ${it?.cats?.size ? `<tr><th>Type</th><td>${[...it.cats].map(catLink).join(", ")}</td></tr>` : ""}
    ${skillTagRows(d)}
    ${caps.map(c => `<tr><td colspan="2" class="sect">${esc(human(c.$type.replace(/Capability$/, "")))}</td></tr>${capabilityRows(c)}`).join("")}
    <tr><th>Discovered by</th><td>${whoShort(id)}</td></tr>
    <tr><th>Item ID</th><td><code>${esc(id)}</code></td></tr>
  </table>
  ${found ? `<p><b>${esc(name)}</b> was first found by ${foundBy(it.by)}.</p>` : it?.seenBy?.length ? `<p>Nobody has found <b>${esc(name)}</b> yet. It was first spotted by ${it.seenBy.map(p => `${who(p)} <span class="k">${date(it.seenAt?.[p])}</span>`).join(" ")} in a menu the game shows them.</p>` : `<p>Nobody has found <b>${esc(name)}</b> yet.</p>`}
  ${whatItDoes(d)}
  <h2>Where to get it</h2>
  ${gives.length ? `<table class="wt sortable"><tr><th>From</th><th>Skill</th><th class="n">Qty</th><th class="n">Chance</th><th>Requirements</th></tr>${gives.map(u => { const e = W.world[u.entry]; return `<tr class="${e.unlocked ? "" : "locked"}"><td>${entryLink(e.id)}</td><td>${skillLink(e.skill)}</td><td class="n">${esc(u.qty ?? "")}</td><td class="n">${u.chance != null ? pct(u.chance) : ""}</td><td>${reqHtml(e)}</td></tr>`; }).join("")}</table>` : ""}
  ${drops.length ? `<h3>Dropped for us by</h3><table class="wt sortable"><tr><th>Monster</th><th class="n">Received</th><th class="n">Per kill (seen)</th></tr>${drops.map(([m, q]) => `<tr><td>${monsterLink(m)}</td><td class="n">${fmt(q)}</td><td class="n">${W.monsters[m]?.kills ? (q / W.monsters[m].kills).toFixed(3) : ""}</td></tr>`).join("")}</table>` : ""}
  ${sources.length ? `<h3>Arrived in our banks while</h3><ul>${sources.map(s => { const k = s.replace(": ", "|"); return `<li>${W.acts[k] ? actLink(k, s) : esc(s === "Other" ? "Other (shop, chests, farming, rewards…)" : s)}</li>`; }).join("")}</ul>` : ""}
  ${!gives.length && !drops.length && !sources.length ? `<p class="empty">Not recorded yet.</p>` : ""}
  ${needs.length ? `<h2>Used for</h2><table class="wt sortable"><tr><th>Recipe / activity</th><th>Skill</th><th class="n">Qty</th><th>Makes</th></tr>${needs.map(u => { const e = W.world[u.entry]; return `<tr class="${e.unlocked ? "" : "locked"}"><td>${entryLink(e.id)}</td><td>${skillLink(e.skill)}</td><td class="n">${esc(u.qty ?? "")}</td><td>${itemRefs(e).filter(r => r.role === "gives").slice(0, 4).map(r => itemLink(r.id)).join(", ")}</td></tr>`; }).join("")}</table>` : ""}
  ${statTableFor(id, "Our stats")}${discoveryTable(id)}
  ${notesBox(`item-${id}`)}${it ? catBox(it.cats, it.effects) : ""}`;
}
function skillTagRows(d) {
  const tags = d?.BankTags || [];
  const from = tags.filter(t => t.IsProduct).map(t => t.BankTag?.name).filter(Boolean);
  const used = tags.filter(t => t.IsIngredient).map(t => t.BankTag?.name).filter(Boolean);
  return (from.length ? `<tr><th>Comes from</th><td>${from.map(s => W.skills[s] ? skillLink(s) : esc(s)).join(", ")}</td></tr>` : "") +
         (used.length ? `<tr><th>Used in</th><td>${used.map(s => W.skills[s] ? skillLink(s) : esc(s)).join(", ")}</td></tr>` : "");
}
// "What it does": every effect line the game shows in its tooltip, plus combat stats and healing.
function whatItDoes(d) {
  const effects = [], stats = [], other = [];
  (function walk(v, dep) {
    if (v == null || typeof v !== "object" || dep > 8) return;
    if (Array.isArray(v)) return v.forEach(x => walk(x, dep + 1));
    if (v.$effects) { v.$effects.forEach(t => effects.push(cleanText(t))); return; }
    if (v.$type === "CombatStatValue" && v.Stat) { stats.push(v); return; }
    if (v.$ref || v.$component) return;
    for (const [k, x] of Object.entries(v)) if (k !== "Requirements") walk(x, dep + 1);
  })(d.Capabilities, 0);
  for (const c of d.Capabilities || []) {
    if (c?.BaseHealing) other.push(`Heals ${fmt(c.BaseHealing)} HP`);
    if (c?.CurrencyGain?.Quantity) other.push(`Bury for ${fmt(c.CurrencyGain.Quantity)} ${esc(c.CurrencyGain.Currency?.name || "")}`);
    if (c?.FitsInSlot?.name) other.push(`Goes in the ${esc(c.FitsInSlot.name)} toolbelt slot`);
    if (c?.Type?.name && /^Equipment|^Weapon/.test(c.$type)) other.push(`Equipped in the ${esc(c.Type.name)} slot`);
    const reqs = c?.Requirements?.Conditions || [];
    if (reqs.length) other.push(`Requires ${reqs.map(r => `<span class="req">${esc(cleanText(r.$text || human(r.$type)))}</span>`).join(" ")}`);
  }
  if (!effects.length && !stats.length && !other.length) return "";
  return `<h2>What it does</h2>
    ${other.length ? `<ul>${[...new Set(other)].map(t => `<li>${t}</li>`).join("")}</ul>` : ""}
    ${effects.length ? `<ul>${[...new Set(effects)].map(t => `<li><b>${effectLink(t)}</b></li>`).join("")}</ul>` : ""}
    ${stats.length ? `<table class="wt"><tr><th>Stat</th><th class="n">Bonus</th></tr>${stats.map(s => `<tr><td><a href="#/effect/${enc(effectKey(s.Stat.name))}">${esc(s.Stat.name)}</a></td><td class="n">${s.Value > 0 ? "+" : ""}${fmt(s.Value)}</td></tr>`).join("")}</table>` : ""}`;
}

function capabilityRows(c) {
  const rows = [];
  for (const [k, x] of Object.entries(c)) {
    if (k.startsWith("$") || k === "SupportsScoreSearch" || x == null || x === "" || (Array.isArray(x) && !x.length)) continue;
    if (k === "Requirements" && x?.Conditions?.length) { rows.push(`<tr><th>Requires</th><td>${x.Conditions.map(c2 => `<span class="req">${esc(cleanText(c2.$text || c2.$type))}</span>`).join(" ")}</td></tr>`); continue; }
    if (k === "Requirements") continue;
    if (k === "Stats" || (x && typeof x === "object" && !x.$ref && !x.$effects && !Array.isArray(x))) continue;   // shown under "What it does"
    rows.push(`<tr><th>${esc(human(k))}</th><td>${val(x, 1, k)}</td></tr>`);
  }
  return rows.join("");
}

// A spot, recipe, animal, area, dungeon, quest... exactly as the game shows it.
function entryPage(id) {
  const e = W.world[id]; if (!e || !e.unlocked) return notFound();
  if (e.kind === "Enemy") return monsterPage(id);
  const refs = e.data ? itemRefs(e) : [];
  const gives = refs.filter(r => r.role === "gives"), needs = refs.filter(r => r.role === "needs");
  const d = e.data || {};
  const mine = Object.values(W.acts).filter(a => a.skill === e.skill && a.name === e.name);
  const kindLabel = KIND_LABEL[e.kind] || human(e.kind);
  const enemies = ["CombatArea", "Dungeon"].includes(e.kind) ? [...new Set((JSON.stringify(d).match(/"\$ref":"[^"]+","name":"[^"]*","\$kind":"Enemy"/g) || []).map(s => s.split('"')[3]))] : [];
  return `<div class="tabs"><span>${esc(kindLabel)}</span></div>` + header(esc(e.name), `${["Combat", "Quests"].includes(e.skill) ? esc(e.skill) : skillLink(e.skill)} · ${esc(kindLabel)}${e.unlocked ? "" : " · <b>locked</b>"}`) + `
  <table class="infobox"><caption>${esc(e.name)}</caption>
    <tr><th>Skill</th><td>${["Combat", "Quests"].includes(e.skill) ? esc(e.skill) : skillLink(e.skill)}</td></tr>
    ${e.reqs.length ? `<tr><th>Requires</th><td>${reqHtml(e)}</td></tr>` : ""}
    ${d.Darkness ? `<tr><th>Darkness</th><td><span class="dark">${d.Darkness}</span> — <a href="#/light">needs light</a></td></tr>` : ""}
    ${primitiveRows(d, ["Darkness", "HasProgress"])}
    <tr><th>Unlocked by</th><td>${statusCell(e) || "<span class='k'>nobody yet</span>"}</td></tr>
  </table>
  ${e.unlocked ? "" : `<div class="msg">🔒 <b>Locked.</b> The game shows this but nobody has unlocked it yet. Requirements: ${reqHtml(e)}</div>`}
  ${d.Description ? `<p><i>${esc(cleanText(d.Description))}</i></p>` : ""}
  ${e.effects?.length && e.kind !== "AgilityCourse" ? `<h2>Effects</h2><ul>${e.effects.map(t => `<li><b>${effectLink(t)}</b></li>`).join("")}</ul>` : ""}
  ${d.Paths?.length ? `<h2>Paths &amp; obstacles</h2>${d.Paths.map(p => `<h3>${esc(p.Path || "Path")}</h3><table class="wt"><tr><th>#</th><th>Obstacle</th><th>Technique</th><th class="n">Difficulty</th><th class="n">Time</th><th>Bonuses</th></tr>${(p.Obstacles || []).map((o, i) => `<tr><td class="n">${i + 1}</td><td>${esc(o.DisplayName || `Obstacle ${i + 1}`)}${o.IsTrap ? " <span class='pill'>trap</span>" : ""}</td><td>${o.Technique ? val(o.Technique) : ""}</td><td class="n">${o.Difficulty ?? ""}</td><td class="n">${o.BaseInterval ? secs(o.BaseInterval) : ""}</td><td>${(o.$effects || []).map(t => effectLink(cleanText(t))).join("<br>")}</td></tr>`).join("")}</table>`).join("")}` : ""}
  ${gives.length ? `<h2>${e.kind === "Quest" ? "Rewards" : e.kind === "Dungeon" ? "Rewards" : "Gives"}</h2>${refTable(gives, e)}` : ""}
  ${needs.length ? `<h2>Needs</h2>${refTable(needs, e)}` : ""}
  ${enemies.length ? `<h2>Monsters</h2><ul class="cols">${enemies.map(m => `<li>${monsterLink(m)}</li>`).join("")}</ul>` : ""}
  ${e.kind === "Quest" && d.Steps ? `<h2>Steps</h2><ol>${d.Steps.map(s => `<li>${val(s, 1)}</li>`).join("")}</ol>` : ""}
  ${statTableFor(id, "Our stats")}${mine.length ? `<h2>What we actually got</h2>${mine.map(a => `<table class="wt sortable"><tr><th>Item</th><th class="n">Total received</th></tr>${Object.entries(a.outputs).sort((x, y) => y[1] - x[1]).map(([i, q]) => `<tr><td>${itemLink(i)}</td><td class="n">${fmt(q)}</td></tr>`).join("")}</table>`).join("")}` : ""}
  ${notesBox(`w-${id}`)}${e.unlocked ? rawBox(d) : ""}<div class="catbox"><b>Categories:</b> ${["Combat", "Quests"].includes(e.skill) ? esc(e.skill) : skillLink(e.skill)} ${esc(kindLabel)}</div>`;
}
function refTable(refs, e) {
  // Group by item; keep the section it came from (special items, junk, common loot...).
  const rows = refs.map(r => ({ ...r, section: human((r.path.split(".").filter(Boolean).find(p => !/^\d+$/.test(p)) || "").replace(/Products?$/, " items").replace(/^Random /, "")) }));
  const mask = e.kind === "Enemy";
  return `<table class="wt sortable"><tr><th>Item</th><th class="n">Qty</th><th class="n">Chance</th><th>Section</th></tr>${rows.map(r => `<tr><td>${itemLink(r.id, { mask })}</td><td class="n">${esc(r.qty ?? "")}</td><td class="n">${r.chance != null ? pct(r.chance) : ""}</td><td class="k">${esc(r.section)}</td></tr>`).join("")}</table>`;
}

function monsterPage(id) {
  const m = W.monsters[id], e = W.world[id];
  if (!m && !e) return notFound();
  if (!monsterVisible(id)) return notFound();
  const name = m?.name || e?.name;
  const d = e?.data || {};
  const drops = e?.data?.Drops ? itemRefs({ data: { Drops: e.data.Drops } }) : [];
  const seen = Object.entries(m?.drops || {}).sort((a, b) => b[1] - a[1]);
  const areas = Object.values(W.world).filter(a => ["CombatArea", "Dungeon"].includes(a.kind) && JSON.stringify(a.data || {}).includes(`"$ref":"${id}"`));
  const stats = d.Stats?.Stats || [];
  const groupKills = statPlayers().reduce((t, p) => t + (monsterKills(p, id) || 0), 0);
  const anyFought = statPlayers().some(p => monsterKills(p, id) != null);
  return `<div class="tabs"><span>Monster</span></div>` + header(esc(name), groupKills ? `Killed ${fmt(groupKills)}× by the group` : anyFought || m?.completed ? "Fought, not killed yet" : "Not fought yet") + `
  <table class="infobox"><caption>${esc(name)}</caption>
    ${d.CombatLevel != null ? `<tr><th>Combat level</th><td>${d.CombatLevel}</td></tr>` : ""}
    ${d.BaseMaxHitpoints != null ? `<tr><th>Hitpoints</th><td>${fmt(d.BaseMaxHitpoints)}</td></tr>` : ""}
    ${d.AvailableStyles ? `<tr><th>Attack style</th><td>${val(d.AvailableStyles)}</td></tr>` : ""}
    ${d.Element ? `<tr><th>Element</th><td>${val(d.Element)}</td></tr>` : ""}
    ${d.DamageType ? `<tr><th>Damage type</th><td>${val(d.DamageType)}</td></tr>` : ""}
    ${d.BaseArmour ? `<tr><th>Armour</th><td>${fmt(d.BaseArmour)}</td></tr>` : ""}
    ${d.Levels ? `<tr><td colspan="2" class="sect">Levels</td></tr>${Object.entries(d.Levels).map(([k, v]) => `<tr><th>${esc(k.split(":")[1])}</th><td>${v}</td></tr>`).join("")}` : ""}
    ${stats.length ? `<tr><td colspan="2" class="sect">Stats</td></tr>${stats.map(s => `<tr><th>${esc(s.Stat?.name)}</th><td>${s.Stat?.$ref?.endsWith("AttackInterval") ? secs(s.Value) : fmt(s.Value)}</td></tr>`).join("")}` : ""}
    <tr><td colspan="2" class="sect">Kills</td></tr>${statPlayers().map(p => { const k = monsterKills(p, id); return `<tr><th>${who(p)}</th><td>${k == null ? "<span class='k'>— not fought</span>" : fmt(k)}</td></tr>`; }).join("")}
    <tr><th>Discovered by</th><td>${monsterWho(id)}</td></tr>
  </table>
  ${areas.length ? `<p>Found in ${areas.map(a => entryLink(a.id)).join(", ")}.</p>` : ""}
  <h2>Drop table</h2>
  ${drops.length ? `${refTable(drops, { kind: "Enemy" })}<p class="k" style="font-size:13px">From the game. <b>???</b> = a drop none of us has received yet.</p>` : `<p class="empty">${m?.completed ? "No item drops." : "Kill it once to see its drop table."}</p>`}
  ${seen.length ? `<h3>Drops we received</h3><table class="wt sortable"><tr><th>Item</th><th class="n">Received</th><th class="n">Per kill</th></tr>${seen.map(([i, q]) => `<tr><td>${itemLink(i)}</td><td class="n">${fmt(q)}</td><td class="n">${(q / Math.max(1, m.kills)).toFixed(3)}</td></tr>`).join("")}</table>` : ""}
  ${d.Attacks?.length ? `<h2>Attacks</h2>${val(d.Attacks)}` : ""}
  ${d.Passives?.length ? `<h2>Passives</h2>${val(d.Passives)}` : ""}
  ${statTableFor(id, "Our stats")}<h2>Discovered by</h2><table class="wt"><tr><th>Player</th><th>How</th><th class="n">Kills</th><th>Details</th></tr>${monsterDiscovery(id).map(x => `<tr><td>${who(x.p)}</td><td>${x.how}</td><td class="n">${x.kills != null ? fmt(x.kills) : ""}</td><td>${x.where}</td></tr>`).join("")}</table>
  ${notesBox(`monster-${id}`)}<div class="catbox"><b>Categories:</b> <a href="#/monsters">Monsters</a></div>`;
}

function activityPage(id) {
  const a = W.acts[id]; if (!a) return notFound();
  const w = worldFor(a); if (w) return entryPage(w.id);
  const outs = Object.entries(a.outputs).sort((x, y) => y[1] - x[1]);
  return header(esc(a.name), `${skillLink(a.skill)} activity`) + `<h2>What we got</h2>${outs.length ? `<table class="wt">${outs.map(([i, q]) => `<tr><td>${itemLink(i)}</td><td class="n">${fmt(q)}</td></tr>`).join("")}</table>` : `<p class="empty">Nothing recorded.</p>`}${notesBox(`activity-${id}`)}`;
}
function oldAreaPage(id) { return W.world[id] ? entryPage(id) : notFound(); }

function skillPage(name) {
  const s = W.skills[name]; if (!s) return notFound();
  const entries = Object.values(W.world).filter(e => e.skill === name && !NOISE_KINDS.has(e.kind));
  const byKind = {}; entries.forEach(e => (byKind[KIND_LABEL[e.kind] || human(e.kind)] ??= []).push(e));
  const table = list => {
    // In use first, then unlocked-but-not-used, then locked — each part with its own heading row.
    list.sort((a, b) => statusRank(a) - statusRank(b) || (levelOf(a) ?? 0) - (levelOf(b) ?? 0) || a.name.localeCompare(b.name));
    const groups = {}; list.forEach(e => (groups[e.category || ""] ??= []).push(e));
    return Object.entries(groups).map(([g, es]) => `${g ? `<h3>${esc(g)}</h3>` : ""}<table class="wt"><tr><th>Name</th><th class="n">Level</th><th class="n">XP</th><th>Gives</th><th>Needs</th><th>Status</th></tr>${es.map((e, i) => {
      const refs = e.data ? itemRefs(e) : [];
      const gives = [...new Map(refs.filter(r => r.role === "gives").map(r => [r.id, r])).values()];
      const needs = [...new Map(refs.filter(r => r.role === "needs").map(r => [r.id, r])).values()];
      const sep = i === 0 || statusRank(es[i - 1]) !== statusRank(e) ? `<tr class="sep"><td colspan="6">${STATUS_LABEL[statusRank(e)]} <span class="k">(${es.filter(x => statusRank(x) === statusRank(e)).length})</span></td></tr>` : "";
      return `${sep}<tr class="${e.unlocked ? statusRank(e) === 1 ? "idle" : "" : "locked"}"><td>${entryLink(e.id)}</td><td class="n">${levelOf(e) ?? ""}</td><td class="n">${e.data?.BaseExperience ?? ""}</td><td>${gives.slice(0, 5).map(r => itemLink(r.id)).join(", ")}${gives.length > 5 ? ` <span class="k">+${gives.length - 5}</span>` : ""}</td><td>${needs.slice(0, 4).map(r => `${itemLink(r.id)}${r.qty && r.qty !== 1 ? ` ×${r.qty}` : ""}`).join(", ")}</td><td>${statusCell(e)}</td></tr>`;
    }).join("")}</table>`).join("");
  };
  return `<div class="tabs"><span>Skill</span></div>` + header(esc(name), `${entries.filter(e => statusRank(e) === 0).length} in use · ${entries.filter(e => statusRank(e) === 1).length} unlocked but not used yet · ${entries.filter(e => !e.unlocked).length} locked (as the game shows them)`) + statusLegend + `
  <table class="infobox"><caption>${esc(name)}</caption>${Object.entries(s.by).map(([p, x]) => `<tr><th>${who(p)}</th><td>Level ${x.level}${x.levelCap ? ` / ${x.levelCap}` : ""}<div class="bar"><i style="width:${Math.min(100, 100 * x.level / (x.levelCap || 99))}%"></i></div></td></tr>`).join("") || "<tr><td class='empty'>No levels yet</td></tr>"}</table>
  ${nowSection(name)}${Object.entries(byKind).map(([k, list]) => `<h2>${esc(k)}</h2>${table(list)}`).join("") || `<p class="empty">Nothing yet.</p>`}
  ${statTotals(name, `Our ${name} stats`)}${notesBox(`skill-${name}`)}<div class="catbox"><b>Categories:</b> <a href="#/skills">Skills</a></div>`;
}

function categoryPage(name) {
  if (W.skills[name]) return skillPage(name);
  const c = W.cats[name];
  return listPage(`Category: ${name}`, c ? [...c.items] : [], `Items in <b>${esc(name)}</b> (${esc(c?.group || "")}) — found by us, or shown by the game in menus we can see.`) + notesBox(`category-${name}`);
}
const SHAPE_GROUPS = ["Item kinds", "Equipment slots", "Weapon types", "Toolbelt slots"];
const shapeCats = it => [...(it.cats || [])].filter(c => SHAPE_GROUPS.includes(W.cats[c]?.group));
function listPage(title, ids, intro) {
  const list = ids.map(i => W.items[i] || W.seen?.[i]).filter(Boolean).sort((a, b) => (a.notFound ? 1 : 0) - (b.notFound ? 1 : 0) || a.name.localeCompare(b.name));
  return header(esc(title), intro) + (list.length ? `<table class="wt sortable"><tr><th>Item</th><th>Type</th><th>Bonuses</th><th>Where to get it</th><th class="n">Sells for</th><th>Found by</th></tr>${list.map(it => `<tr class="${it.notFound ? "locked" : ""}"><td>${itemLink(it.id)}</td><td>${shapeCats(it).slice(0, 3).map(catLink).join(", ")}</td><td>${(it.effects || []).filter(t => !/Attack Bonus|Defence Bonus/.test(t)).slice(0, 3).map(effectLink).join("<br>")}</td><td>${howToGet(it)}</td><td class="n">${it.sellPrice ? fmt(it.sellPrice) : ""}</td><td>${whoShort(it.id)}</td></tr>`).join("")}</table>` : `<p class="empty">Nothing discovered here yet.</p>`);
}
function howToGet(it) {
  const parts = [];
  (W.uses[it.id] || []).filter(u => u.role === "gives" && W.world[u.entry]?.unlocked).slice(0, 3).forEach(u => parts.push(`${entryLink(u.entry)}${u.chance != null && u.chance < 1 ? ` <span class="k">${pct(u.chance)}</span>` : ""}`));
  if (!parts.length) Object.entries(it.droppedBy).slice(0, 2).forEach(([m]) => parts.push(`${monsterLink(m)} drop`));
  if (!parts.length) [...it.sources].slice(0, 2).forEach(s => parts.push(esc(s)));
  return parts.join(", ") || "<span class='k'>—</span>";
}
function categoriesPage() {
  const groups = {}; Object.values(W.cats).forEach(c => (groups[c.group] ??= []).push(c));
  return header("All categories") + Object.entries(groups).map(([g, cs]) => `<h2>${esc(g)}</h2><ul class="cols">${cs.sort((a, b) => a.name.localeCompare(b.name)).map(c => `<li>${catLink(c.name)} <span class="k">(${c.items.size})</span></li>`).join("")}</ul>`).join("");
}
function monstersPage() {
  const ids = [...W.visibleEnemies].sort((a, b) => monsterName(a).localeCompare(monsterName(b)));
  return header("Monsters", "Every monster we have fought or can see in an unlocked area.") + `<table class="wt sortable"><tr><th>Monster</th><th class="n">Combat level</th><th class="n">HP</th><th>Style</th>${statPlayers().map(p => `<th class="n">${who(p)} kills</th>`).join("")}<th>Discovered by</th></tr>${ids.map(id => { const d = W.world[id]?.data || {}; return `<tr><td>${monsterLink(id)}</td><td class="n">${d.CombatLevel ?? ""}</td><td class="n">${d.BaseMaxHitpoints ? fmt(d.BaseMaxHitpoints) : ""}</td><td>${d.AvailableStyles ? val(d.AvailableStyles) : ""}</td>${statPlayers().map(p => { const k = monsterKills(p, id); return `<td class="n">${k == null ? "<span class='k'>—</span>" : fmt(k)}</td>`; }).join("")}<td>${monsterWho(id)}</td></tr>`; }).join("")}</table>`;
}
function areasPage() {
  const list = Object.values(W.world).filter(e => ["CombatArea", "Dungeon"].includes(e.kind)).sort((a, b) => (a.kind.localeCompare(b.kind)) || a.name.localeCompare(b.name));
  return header("Areas & dungeons") + `<table class="wt sortable"><tr><th>Name</th><th>Type</th><th>Difficulty</th><th class="n">Darkness</th><th>Status</th></tr>${list.map(e => `<tr class="${e.unlocked ? "" : "locked"}"><td>${entryLink(e.id)}</td><td>${e.kind === "Dungeon" ? "Dungeon" : "Area"}</td><td>${e.data?.Difficulty ? val(e.data.Difficulty) : ""}</td><td class="n">${e.data?.Darkness ? `<span class="dark">${e.data.Darkness}</span>` : ""}</td><td>${statusCell(e)}</td></tr>`).join("")}</table>`;
}
function lightPage() {
  const dark = Object.values(W.world).filter(e => e.data?.Darkness > 0).sort((a, b) => a.data.Darkness - b.data.Darkness);
  const lightReqs = Object.values(W.world).filter(e => e.reqs.some(r => r.type === "LightCondition"));
  // Light sources = everything whose game data gives a "Light" bonus (e.g. Glowstone Ring: "+10 Light").
  const lightFx = Object.values(W.effects).filter(e => /\bLight\b/i.test(e.name));
  const rows = lightFx.flatMap(e => e.rows).sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  return header("Darkness & light", "Some places are dark — you need enough light to fight or work there.") + `
  <h2>Dark places we know</h2>${dark.length ? `<table class="wt sortable"><tr><th>Place</th><th class="n">Darkness</th><th>Status</th></tr>${dark.map(e => `<tr class="${e.unlocked ? "" : "locked"}"><td>${entryLink(e.id)}</td><td class="n"><span class="dark">${e.data.Darkness}</span></td><td>${e.unlocked ? "unlocked" : reqHtml(e)}</td></tr>`).join("")}</table>` : `<p class="empty">None of the places we can see are dark (yet).</p>`}
  ${lightReqs.length ? `<h2>Things that require light</h2><ul>${lightReqs.map(e => `<li>${entryLink(e.id)} — ${reqHtml(e)}</li>`).join("")}</ul>` : ""}
  <h2>Light sources</h2>${rows.length ? `<table class="wt sortable"><tr><th>Source</th><th>Bonus</th><th class="n">Light</th><th>Where to get it</th><th>Discovered by</th></tr>${rows.map(r => {
      const it = r.type === "item" ? (W.items[r.id] || W.seen?.[r.id]) : null;
      return `<tr class="${r.notFound ? "locked" : ""}"><td>${r.type === "item" ? itemLink(r.id) : entryLink(r.id)}</td><td>${esc(r.text)}</td><td class="n">${r.value ?? ""}</td><td>${it ? howToGet(it) : ""}</td><td>${r.type === "item" ? whoShort(r.id) : unlockedShort(W.world[r.id])}</td></tr>`; }).join("")}</table>` : `<p class="empty">Nothing with a Light bonus is known yet.</p>`}
  <p class="k" style="font-size:13px">Taken from the game's own bonus data: anything whose tooltip gives Light — items we have and items the game shows us.</p>${notesBox("light")}`;
}
function questsPage() {
  const list = Object.values(W.world).filter(e => e.kind === "Quest").sort((a, b) => (a.data?.Category?.name || "").localeCompare(b.data?.Category?.name || "") || a.name.localeCompare(b.name));
  return header("Quests") + `<table class="wt sortable"><tr><th>Quest</th><th>Act</th><th>Status</th></tr>${list.map(e => `<tr class="${e.unlocked ? "" : "locked"}"><td>${entryLink(e.id)}</td><td>${e.data?.Category ? val(e.data.Category) : ""}</td><td>${statusCell(e)}</td></tr>`).join("")}</table>`;
}
function skillsPage() {
  const ps = Object.keys(W.players);
  const rows = Object.values(W.skills).sort((a, b) => a.name.localeCompare(b.name));
  const total = p => rows.reduce((t, s) => t + (s.by[p]?.level || 0), 0);
  return header("Skills") + `<table class="wt sortable"><tr><th>Skill</th><th class="n">Unlocked</th>${ps.map(p => `<th class="n">${who(p)}</th>`).join("")}</tr>${rows.map(s => { const best = Math.max(0, ...ps.map(p => s.by[p]?.level || 0)); const es = Object.values(W.world).filter(e => e.skill === s.name && !NOISE_KINDS.has(e.kind)); return `<tr><td>${skillLink(s.name)}</td><td class="n">${es.filter(e => e.unlocked).length} / ${es.length}</td>${ps.map(p => `<td class="n" ${s.by[p]?.level === best && ps.length > 1 ? "style='font-weight:700'" : ""}>${s.by[p]?.level ?? "–"}</td>`).join("")}</tr>`; }).join("")}<tr><th>Total</th><th></th>${ps.map(p => `<th class="n">${total(p)}</th>`).join("")}</tr></table>`;
}
function playersPage() {
  const label = { ItemCompletion: "Items", EnemyCompletion: "Monsters", SkillCompletion: "Skills", QuestsCompletion: "Quests", PetsCompletion: "Pets", MasteryGuildCompletion: "Mastery guild" };
  return header("Players") + Object.entries(W.players).map(([p, d]) => `<h2>${who(p)} ${esc(d.character)}</h2><p>${Object.keys(d.items || {}).length} items · ${Object.values(d.monsters || {}).filter(m => m.completed || m.kills).length} monsters · last update ${ago(d.updated)}</p>
    ${d.completion && Object.keys(d.completion).length ? `<table class="wt">${Object.entries(d.completion).map(([k, v]) => `<tr><th>${esc(label[k] || human(k))}</th><td class="n">${pct(v)}</td><td style="width:200px"><div class="bar"><i style="width:${v * 100}%"></i></div></td></tr>`).join("")}</table>` : ""}`).join("") + skillsPage().replace(/^<h1>.*?<\/h1>/, "<h2>Levels</h2>") + statTotals(null, "All stats compared");
}
function effectsPage() {
  const list = Object.values(W.effects).sort((a, b) => a.name.localeCompare(b.name));
  const groups = {};
  for (const e of list) { const m = e.name.match(/\b(?:in|for|to|with)\s+([A-Z][a-z]+)\s*$/); (groups[m && W.skills[m[1]] ? m[1] : "General & combat"] ??= []).push(e); }
  return header("Effects", "Every bonus the game describes on things we've found or unlocked — click one to see all sources, best first.") +
    `<p><input id="effFilter" type="search" placeholder="Filter effects…" style="width:100%;max-width:420px;padding:7px 10px;border:1px solid var(--line);border-radius:4px;background:var(--page);color:var(--text);font:inherit"></p>` +
    Object.entries(groups).sort((a, b) => a[0] === "General & combat" ? 1 : b[0] === "General & combat" ? -1 : a[0].localeCompare(b[0]))
      .map(([g, es]) => `<section class="effgroup"><h2>${esc(g)}</h2><ul class="cols">${es.map(e => `<li data-eff="${esc(e.name.toLowerCase())}"><a href="#/effect/${enc(e.name)}">${esc(e.name)}</a> <span class="k">(${e.rows.length})</span></li>`).join("")}</ul></section>`).join("");
}
function effectPage(key) {
  const e = W.effects[key];
  if (!e) return header(esc(key)) + `<p class="empty">Nothing we've found gives this yet.</p>`;
  const rows = [...e.rows].sort((a, b) => Math.abs(b.value ?? 0) - Math.abs(a.value ?? 0));
  return `<div class="tabs"><span>Effect</span></div>` + header(esc(e.name), `${rows.length} source${rows.length === 1 ? "" : "s"} we know`) +
    `<table class="wt sortable"><tr><th>Source</th><th>Type</th><th>Effect</th><th class="n">Value</th><th>How to get it</th><th>Discovered by</th></tr>${rows.map(r => {
      if (r.type === "item") { const it = W.items[r.id] || W.seen?.[r.id]; return `<tr class="${r.notFound ? "locked" : ""}"><td>${itemLink(r.id)}</td><td>${it ? shapeCats(it).filter(c => W.cats[c]?.group !== "Item kinds").map(catLink).join(", ") || "Item" : "Item"}</td><td>${esc(r.text)}</td><td class="n">${r.value ?? ""}</td><td>${it ? howToGet(it) : ""}</td><td>${whoShort(r.id)}</td></tr>`; }
      const w = W.world[r.id]; return `<tr><td>${entryLink(r.id)}</td><td>${esc(w.skill)} · ${esc(KIND_LABEL[w.kind] || human(w.kind))}</td><td>${esc(r.text)}</td><td class="n">${r.value ?? ""}</td><td>${reqHtml(w)}</td><td>${unlockedShort(w)}</td></tr>`;
    }).join("")}</table>${notesBox(`effect-${key}`)}`;
}
document.addEventListener("input", ev => {
  if (ev.target.id !== "effFilter") return;
  const q = ev.target.value.toLowerCase().trim();
  document.querySelectorAll("[data-eff]").forEach(li => li.style.display = !q || q.split(/\s+/).every(w => li.dataset.eff.includes(w)) ? "" : "none");
});

function recentPage() { return header("Recent changes", "Newest discoveries first.") + feedList(W.feed.slice(0, 300)); }

// ------------------------------------------------------------------ search
function searchIndex() {
  return [
    ...Object.values(W.effects).map(x => ({ href: `#/effect/${enc(x.name)}`, name: x.name, kind: `Effect · ${x.rows.length} source${x.rows.length === 1 ? "" : "s"}`, text: x.name })),
    ...Object.values(W.items).map(x => ({ href: `#/item/${enc(x.id)}`, name: x.name, kind: x.effects?.length ? `Item · ${x.effects.slice(0, 2).join(", ")}` : "Item", icon: x.id, text: `${x.name} ${x.description || ""} ${[...x.cats].join(" ")} ${[...x.sources].join(" ")} ${(x.effects || []).join(" ")}` })),
    ...Object.values(W.seen || {}).map(x => ({ href: `#/item/${enc(x.id)}`, name: x.name, kind: "Item (not found yet)", icon: x.id, text: `${x.name} ${(x.effects || []).join(" ")}` })),
    ...[...W.visibleEnemies].map(id => ({ href: `#/monster/${enc(id)}`, name: monsterName(id), kind: "Monster", text: monsterName(id) })),
    ...Object.values(W.world).filter(e => e.unlocked && e.kind !== "Enemy" && !NOISE_KINDS.has(e.kind)).map(e => ({ href: `#/w/${enc(e.id)}`, name: e.name, kind: `${e.skill} · ${KIND_LABEL[e.kind] || human(e.kind)}${e.unlocked ? "" : " 🔒"}`, text: `${e.name} ${e.skill} ${e.data?.Category?.name || ""} ${(e.effects || []).join(" ")}` })),
    ...Object.values(W.skills).map(x => ({ href: `#/skill/${enc(x.name)}`, name: x.name, kind: "Skill", text: x.name })),
    ...Object.values(W.cats).map(x => ({ href: `#/category/${enc(x.name)}`, name: x.name, kind: "Category", text: x.name })),
  ];
}
function search(q) {
  const t = q.trim().toLowerCase(); if (!t) return [];
  const words = t.split(/\s+/);
  return searchIndex().map(r => {
    const n = r.name.toLowerCase(), h = `${r.text} ${r.kind}`.toLowerCase();
    if (!words.every(w => h.includes(w))) return null;
    return { ...r, score: (n === t ? 0 : n.startsWith(t) ? 1 : n.includes(t) ? 2 : 3) + (/not found|🔒/.test(r.kind) ? 0.5 : 0) };
  }).filter(Boolean).sort((a, b) => a.score - b.score || a.name.localeCompare(b.name));
}
function searchPage(q) {
  const res = search(q);
  return header(`Search: ${esc(q)}`, `${res.length} result${res.length === 1 ? "" : "s"}`) + (res.length ? `<ul class="feed">${res.slice(0, 400).map(r => `<li><a href="${r.href}">${r.icon ? icon(r.icon) : ""}${esc(r.name)}</a> <span class="k">· ${esc(r.kind)}</span></li>`).join("")}</ul>` : `<p class="empty">Nothing we know matches. Maybe nobody has found it yet!</p>`);
}

const catBox = (cats, effects) => (cats?.size || effects?.length) ? `<div class="catbox">${cats?.size ? `<b>Categories:</b> ${[...cats].map(catLink).join(" ")}` : ""}${effects?.length ? `<br><b>Bonuses:</b> ${[...new Set(effects.map(effectKey))].map(k => `<a href="#/effect/${enc(k)}">${esc(k)}</a>`).join(" ")}` : ""}</div>` : "";

// ------------------------------------------------------------------ notes (stored on the data branch)
const notesBox = key => `<h2>Notes</h2><div class="notes" id="notes" data-key="${esc(key)}"><p class="empty">Loading notes…</p></div>`;
const notePath = key => `notes/${slug(key)}.md`;
async function loadNotes(key) {
  const box = $("#notes"); if (!box) return;
  let text = "";
  try { text = await getText(notePath(key)); } catch {}
  if ($("#notes")?.dataset.key !== key) return;
  box.innerHTML = `${text.trim() ? `<div class="note">${linkify(esc(text))}</div>` : `<p class="empty">No notes yet. Add tips like "needs a light source" — write [[Item name]] to link a page.</p>`}<button class="btn" id="editNotes">✎ Edit notes</button>`;
  $("#editNotes").onclick = () => {
    box.innerHTML = `<textarea id="noteText" placeholder="Tips, requirements, strategies…">${esc(text)}</textarea><p><button class="btn primary" id="saveNotes">Save</button> <button class="btn" id="cancelNotes">Cancel</button> <span class="k" id="noteMsg"></span></p>`;
    $("#cancelNotes").onclick = () => loadNotes(key);
    $("#saveNotes").onclick = async () => {
      $("#noteMsg").textContent = "Saving…";
      try { await putText(notePath(key), $("#noteText").value, `Notes: ${key}`); loadNotes(key); }
      catch (e) { $("#noteMsg").textContent = `${e.message} (does your token have write access?)`; }
    };
  };
}
function linkify(html) {
  return html.replace(/\[\[([^\]]+)\]\]/g, (_, name) => {
    const r = search(name.replace(/&amp;/g, "&"))[0];
    return r && r.name.toLowerCase() === name.toLowerCase() ? `<a href="${r.href}">${name}</a>` : `<a class="new" href="#/search/${enc(name)}">${name}</a>`;
  });
}

// ------------------------------------------------------------------ sidebar, search box, sorting, sign-in
function sidebar(kind, arg) {
  const on = (k, a) => kind === k && (a === undefined || a === arg) ? "on" : "";
  $("#side").innerHTML = `<a class="logo" href="#/">${esc(CFG.title || "Melvor Tracker")}<small>Only what we've discovered</small></a>
  <a class="${on("")}" href="#/">Main page</a><a class="${on("recent")}" href="#/recent">Recent changes</a><a href="#" id="random">Random page</a>
  <h4>Browse</h4><a class="${on("items")}" href="#/items">All items</a><a class="${on("monsters")}" href="#/monsters">Monsters</a><a class="${on("areas")}" href="#/areas">Areas &amp; dungeons</a><a class="${on("quests")}" href="#/quests">Quests</a><a class="${on("effects")}" href="#/effects">Effects &amp; bonuses</a><a class="${on("light")}" href="#/light">Darkness &amp; light</a><a class="${on("categories")}" href="#/categories">All categories</a>
  <h4>Skills</h4>${Object.keys(W.skills).sort().map(s => `<a class="${on("skill", s)}" href="#/skill/${enc(s)}">${esc(s)}</a>`).join("")}
  <h4>Group</h4><a class="${on("players")}" href="#/players">Players</a><a href="#" id="signout">Sign out</a>`;
  $("#random").onclick = e => { e.preventDefault(); const all = searchIndex().filter(r => !/Category|not found|🔒/.test(r.kind)); if (all.length) location.hash = all[Math.floor(Math.random() * all.length)].href; };
  $("#signout").onclick = e => { e.preventDefault(); try { localStorage.removeItem("ghToken"); } catch {} TOKEN = ""; signIn(); };
}

let sel = -1;
$("#q").addEventListener("input", () => { sel = -1; showSuggest(); });
$("#q").addEventListener("keydown", e => {
  const links = [...document.querySelectorAll("#suggest a")];
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); sel = Math.max(-1, Math.min(links.length - 1, sel + (e.key === "ArrowDown" ? 1 : -1))); links.forEach((l, i) => l.classList.toggle("sel", i === sel)); }
  else if (e.key === "Enter") { location.hash = sel >= 0 && links[sel] ? links[sel].getAttribute("href") : `#/search/${enc($("#q").value)}`; hideSuggest(); }
  else if (e.key === "Escape") hideSuggest();
});
document.addEventListener("click", e => { if (!e.target.closest(".search")) hideSuggest(); });
function showSuggest() {
  if (!W.loaded) return;
  const res = search($("#q").value).slice(0, 10), box = $("#suggest");
  box.innerHTML = res.map(r => `<a href="${r.href}">${r.icon ? icon(r.icon) : ""}${esc(r.name)}<span class="k">${esc(r.kind)}</span></a>`).join("") + ($("#q").value.trim() ? `<a href="#/search/${enc($("#q").value)}"><i>Search for “${esc($("#q").value)}”</i></a>` : "");
  box.style.display = $("#q").value.trim() ? "block" : "none";
  box.querySelectorAll("a").forEach(a => a.addEventListener("click", hideSuggest));
}
function hideSuggest() { $("#suggest").style.display = "none"; }

function sortable(table) {
  const head = table.rows[0]; if (!head || head.dataset.sortable) return; head.dataset.sortable = 1;
  [...head.cells].forEach((th, col) => th.addEventListener("click", () => {
    const rows = [...table.rows].slice(1), dir = th.dataset.dir === "asc" ? -1 : 1; th.dataset.dir = dir === 1 ? "asc" : "desc";
    const key = r => { const t = r.cells[col]?.textContent.trim() || ""; const n = parseFloat(t.replace(/[,%×]/g, "")); return isNaN(n) ? t.toLowerCase() : n; };
    rows.sort((a, b) => { const x = key(a), y = key(b); return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y))) * dir; });
    rows.forEach(r => table.tBodies[0].appendChild(r));
  }));
}

function signIn(msg) {
  $("#status").textContent = "Not signed in";
  $("#side").innerHTML = `<a class="logo" href="#/">${esc(CFG.title || "Melvor Tracker")}<small>Only what we've discovered</small></a>`;
  $("#page").innerHTML = header("Sign in") + `<div class="msg"><b>${esc(msg || "This wiki lives in a private GitHub repository.")}</b><br>
    Paste your GitHub token for <code>${esc(CFG.repo)}</code> — the same one as in your mod's <code>config.json</code>. It is stored only in this browser.
    <input id="tok" type="password" placeholder="github_pat_…"><p><button class="btn primary" id="tokSave">Sign in</button></p></div>`;
  $("#tokSave").onclick = () => { TOKEN = $("#tok").value.trim(); try { localStorage.setItem("ghToken", TOKEN); } catch {} load(); };
}

$("#refresh").onclick = load;
setInterval(() => { if (TOKEN && !document.hidden) load(); }, 5 * 60 * 1000);
load();
