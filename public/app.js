// DATABASE VERSION: browser -> Express API -> Mongoose -> MongoDB Atlas.
// The database password is NEVER in this browser file; it stays in the private .env.

const WORLD_W = 1600, WORLD_H = 1200, CX = 800, CY = 600; // size of the map and where "You" sits
const EMOJIS = ["🍜", "🍕", "🌮", "🍣", "🥟", "🍛", "🧋", "🍩"];

// Other participants now come from MongoDB (not a hard-coded fake array).
let community = [];
// A random local-browser ID identifies a demo record across page reloads.
// IMPORTANT: Without Clerk, this is NOT secure ownership; use fictional test names only.
const ID_KEY = "cg_demo_browser_id";
let browserId = localStorage.getItem(ID_KEY);
if (!browserId) { browserId = crypto.randomUUID(); localStorage.setItem(ID_KEY, browserId); }

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || `Request failed (${response.status})`);
  return body;
}

async function loadProfiles() {
  const profiles = await api("/api/profiles"); // GET: fetch saved data from Atlas via Express.
  me = profiles.find(p => p.browserId === browserId) || null;
  community = profiles.filter(p => p.browserId !== browserId);
  render();
}

let me = null; // null until the person saves a profile: { name, emoji, foods }

const $ = id => document.getElementById(id);
const map = $("map"), world = $("world"), card = $("card");
const form = $("food-form"), foodInputs = [1, 2, 3].map(n => $("food" + n));

// ---------- Matching helpers ----------
// "Ramen", " ramen " and "RAMEN!" count as the same food.
function clean(food) { return food.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, "").trim(); }

// Which of MY foods does this person also have?
function sharedWith(person) {
  return me.foods.filter(mine => person.foods.some(theirs => clean(theirs) === clean(mine)));
}

// ["a","b","c"] -> "a, b and c"
function say(list) { return list.length < 2 ? list.join("") : list.slice(0, -1).join(", ") + " and " + list.at(-1); }

// ---------- Tabs ----------
function showView(name) {
  ["map", "matches", "profile"].forEach(v => {
    $("view-" + v).hidden = v !== name;
    $("tab-" + v).setAttribute("aria-selected", v === name);
  });
  card.hidden = true;
  if (name === "map") centerOnMe();
}
document.querySelectorAll("[data-view]").forEach(el =>
  el.addEventListener("click", () => showView(el.dataset.view)));

// ---------- Map ----------
function makeNode(person, shared, x, y, isMe) {
  const node = document.createElement(isMe ? "div" : "button");
  node.className = "node" + (isMe ? " me" : "") + (shared.length ? " hit" : "");
  node.style.left = x + "px";
  node.style.top = y + "px";
  node.setAttribute("aria-label", isMe ? "You" : person.name + ", " + shared.length + " foods in common");
  node.textContent = person.emoji;
  const tag = document.createElement("span");
  tag.className = "tag";
  tag.textContent = isMe ? "You" : person.name;
  node.append(tag);
  if (!isMe && shared.length) {
    const badge = document.createElement("span");
    badge.className = "badge";
    badge.textContent = shared.length;
    node.append(badge);
  }
  if (!isMe) node.addEventListener("click", () => { if (!justDragged) openCard(person, shared); });
  return node;
}

function drawMap() {
  world.innerHTML = "";
  $("map-empty").hidden = !!me;
  world.hidden = !me;
  if (!me) return;

  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("width", WORLD_W);
  svg.setAttribute("height", WORLD_H);
  world.append(svg);

  const nodes = [];
  community.forEach((person, i) => {
    const shared = sharedWith(person);
    // More foods in common = closer to the centre. The angle spreads people around the circle.
    const radius = 170 + (3 - shared.length) * 110;
    const angle = i * 2.4;
    const x = CX + radius * Math.cos(angle), y = CY + radius * Math.sin(angle);
    if (shared.length) { // glowing stitched line to anyone we match with
      const line = document.createElementNS(NS, "line");
      line.setAttribute("x1", CX); line.setAttribute("y1", CY);
      line.setAttribute("x2", x); line.setAttribute("y2", y);
      line.setAttribute("stroke", "#ffc857");
      line.setAttribute("stroke-width", 2 + shared.length * 2);
      line.setAttribute("stroke-dasharray", "10 8");
      line.setAttribute("stroke-linecap", "round");
      svg.append(line);
    }
    nodes.push(makeNode(person, shared, x, y, false));
  });
  world.append(makeNode(me, [], CX, CY, true), ...nodes);
}

// ---------- Dragging the map ----------
let tx = 0, ty = 0, drag = null, justDragged = false;

function applyPan() {
  // Keep the world from being dragged completely off screen.
  tx = Math.min(0, Math.max(map.clientWidth - WORLD_W, tx));
  ty = Math.min(0, Math.max(map.clientHeight - WORLD_H, ty));
  world.style.transform = "translate(" + tx + "px," + ty + "px)";
}
function centerOnMe() {
  tx = map.clientWidth / 2 - CX;
  ty = map.clientHeight / 2 - CY;
  applyPan();
}
map.addEventListener("pointerdown", e => { drag = { x: e.clientX, y: e.clientY, tx, ty, moved: false }; });
map.addEventListener("pointermove", e => {
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) > 5) { // only count as a drag after a few pixels
    drag.moved = true;
    map.setPointerCapture(e.pointerId);
    map.classList.add("grabbing");
  }
  if (drag.moved) { tx = drag.tx + dx; ty = drag.ty + dy; applyPan(); }
});
map.addEventListener("pointerup", () => {
  justDragged = !!(drag && drag.moved);       // stops a drag from also counting as a click
  setTimeout(() => { justDragged = false; }, 0);
  drag = null;
  map.classList.remove("grabbing");
});
window.addEventListener("resize", () => { if (!$("view-map").hidden) applyPan(); });

// ---------- Profile card ----------
function openCard(person, shared) {
  $("card-emoji").textContent = person.emoji;
  $("card-name").textContent = person.name;
  $("card-shared").textContent = shared.length
    ? "You both love " + say(shared) + "."
    : "No foods in common yet, but that could be a good question to ask!";
  const chips = $("card-foods");
  chips.innerHTML = "";
  person.foods.forEach(food => {
    const li = document.createElement("li");
    li.textContent = food;
    if (shared.some(s => clean(s) === clean(food))) li.className = "shared";
    chips.append(li);
  });
  // An open-ended question (from our research) to start a conversation.
  $("card-starter").textContent = shared.length
    ? "Try asking: “What’s the story behind " + shared[0] + " for you?”"
    : "Try asking: “What’s a food that reminds you of home?”";
  card.hidden = false;
  $("card-close").focus();
}
$("card-close").addEventListener("click", () => { card.hidden = true; });
document.addEventListener("keydown", e => { if (e.key === "Escape") card.hidden = true; });
card.addEventListener("pointerdown", e => e.stopPropagation()); // don't start a drag from the card

// ---------- Matches list (same info as text) ----------
function drawMatches() {
  const list = $("match-list");
  list.innerHTML = "";
  const rows = me ? community.map(p => ({ p, s: sharedWith(p) })).filter(r => r.s.length)
                      .sort((a, b) => b.s.length - a.s.length) : [];
  if (rows.length === 0) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = me ? "No matches yet. Others may join soon." : "Save your profile to see what you share.";
    list.append(li);
    return;
  }
  rows.forEach(r => {
    const li = document.createElement("li");
    li.textContent = r.p.emoji + " " + r.p.name + " also loves " + say(r.s) + ".";
    list.append(li);
  });
}

// ---------- Profile form: create, update, delete ----------
EMOJIS.forEach((emoji, i) => {
  const label = document.createElement("label");
  label.innerHTML = '<input type="radio" name="emoji" value="' + emoji + '"' + (i === 0 ? " checked" : "") +
    '><span>' + emoji + "</span>";
  $("emoji-picker").append(label);
});

function validate(name, foods) {
  if (name === "") return "Please enter your name.";
  if (foods.some(f => f === "")) return "Please fill in all three foods.";
  if (foods.some(f => f.length > 40)) return "Each food must be 40 characters or fewer.";
  if (new Set(foods.map(clean)).size < 3) return "Please enter three different foods.";
  return "";
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  const name = $("name").value.trim();
  const foods = foodInputs.map(input => input.value.trim());
  const emoji = form.querySelector("input[name=emoji]:checked").value;
  const error = validate(name, foods);
  $("message").textContent = error;
  if (error) return;

  const data = { browserId, name, emoji, foods };
  $("save-btn").disabled = true;
  try {
    // POST means CREATE; PUT means UPDATE. Both operations save to MongoDB.
    await api(me ? "/api/profiles/" + browserId : "/api/profiles", {
      method: me ? "PUT" : "POST", body: JSON.stringify(data)
    });
    await loadProfiles(); // GET again: immediately show data retrieved from database.
    $("message").textContent = "Your profile has been saved!";
    showView("map");
  } catch (err) { $("message").textContent = err.message; }
  finally { $("save-btn").disabled = false; }
});

$("delete-btn").addEventListener("click", async () => {
  if (!me || !confirm("Are you sure you want to delete your profile?")) return;
  try {
    await api("/api/profiles/" + browserId, { method: "DELETE" });
    await loadProfiles();
    $("message").textContent = "Your profile was deleted.";
    showView("profile");
  } catch (err) { $("message").textContent = err.message; }
});

function fillForm() {
  $("name").value = me ? me.name : "";
  foodInputs.forEach((input, i) => { input.value = me ? me.foods[i] : ""; });
  const pick = form.querySelector('input[name=emoji][value="' + (me ? me.emoji : EMOJIS[0]) + '"]');
  if (pick) pick.checked = true;
  $("save-btn").textContent = me ? "Update my profile" : "Join the Map →";
  $("delete-btn").hidden = !me;
}

// Redraw everything from the current data.
function render() { drawMap(); drawMatches(); fillForm(); }

render();
showView("profile");
loadProfiles().catch(err => {
  $("message").textContent = "Cannot load MongoDB profiles: " + err.message;
});
