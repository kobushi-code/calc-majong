import { calculateMahjongSoulHand } from "./riichi-adapter.js";

const initialState = () => ({
  tiles: [], melds: [], doraIndicators: [], inputMode: "tile", dealer: false,
  winType: "ron", riichi: false, doubleRiichi: false, ippatsu: false,
  lastTile: false, afterKan: false,
  roundWind: 1, seatWind: 2, honba: 0, sticks: 0
});
const state = initialState();
const $ = (selector) => document.querySelector(selector);
const format = (number) => number.toLocaleString("ja-JP");
const categoryNames = { m: "萬子", p: "筒子", s: "索子", z: "字牌" };
const assetNames = { z1: "Ton", z2: "Nan", z3: "Shaa", z4: "Pei", z5: "Haku", z6: "Hatsu", z7: "Chun" };
const meldNames = { chi: "チー", pon: "ポン", minkan: "明槓", ankan: "暗槓" };
const baseId = (id) => id[1] === "0" ? `${id[0]}5` : id;

function tileAsset(id) {
  const suitNames = { m: "Man", p: "Pin", s: "Sou" };
  if (id[1] === "0") return `/assets/tiles/${suitNames[id[0]]}5-Dora.svg`;
  return `/assets/tiles/${assetNames[id] || `${suitNames[id[0]]}${id[1]}`}.svg`;
}

function tileMarkup(id, attrs = "") {
  return `<button class="tile" ${attrs} aria-label="${id}"><img src="${tileAsset(id)}" alt="" /></button>`;
}

function meldTiles(meld) {
  const suit = meld.tile[0], n = Number(meld.tile[1]);
  let ids = meld.type === "chi" ? [`${suit}${n}`, `${suit}${n + 1}`, `${suit}${n + 2}`] : Array(meld.type.includes("kan") ? 4 : 3).fill(meld.tile);
  if (meld.red) { const i = ids.findIndex((id) => id === `${suit}5`); if (i >= 0) ids[i] = `${suit}0`; }
  return ids;
}

function usedCount(id) {
  const normalized = baseId(id);
  return [...state.tiles, ...state.melds.flatMap(meldTiles), ...state.doraIndicators].filter((tile) => baseId(tile) === normalized).length;
}

function redUsed(suit, exceptMeld = -1) {
  if (state.tiles.includes(`${suit}0`)) return true;
  return state.melds.some((meld, index) => index !== exceptMeld && meld.red && meld.tile[0] === suit);
}

function buildPicker() {
  $("#tiles").innerHTML = ["m", "p", "s"].map((suit) => {
    const regular = Array.from({ length: 9 }, (_, i) => tileMarkup(`${suit}${i + 1}`, `data-tile="${suit}${i + 1}"`)).join("");
    return `<div class="tile-group"><p>${categoryNames[suit]}</p><div class="tile-row">${regular}${tileMarkup(`${suit}0`, `data-tile="${suit}0"`)}</div></div>`;
  }).join("") + `<div class="tile-group"><p>字牌</p><div class="tile-row honors">${Array.from({ length: 7 }, (_, i) => tileMarkup(`z${i + 1}`, `data-tile="z${i + 1}"`)).join("")}</div></div>`;
}

function canAdd(id) {
  if (state.inputMode === "dora") return id[1] !== "0" && state.doraIndicators.length < 5 && usedCount(id) < 4;
  if (state.inputMode === "tile") return state.tiles.length < 14 - state.melds.length * 3 && usedCount(id) < 4 && (id[1] !== "0" || !redUsed(id[0]));
  if (state.melds.length >= 4 || id[1] === "0") return false;
  let proposed;
  if (state.inputMode === "chi") {
    if (id[0] === "z" || Number(id[1]) > 7) return false;
    proposed = [`${id[0]}${id[1]}`, `${id[0]}${Number(id[1]) + 1}`, `${id[0]}${Number(id[1]) + 2}`];
  } else proposed = Array(state.inputMode.includes("kan") ? 4 : 3).fill(id);
  return proposed.every((tile, _, list) => usedCount(tile) + list.filter((x) => x === tile).length <= 4);
}

function renderHand() {
  const target = 14 - state.melds.length * 3;
  $("#tileCount").textContent = `${state.tiles.length} / ${target}`;
  $("#hand").classList.toggle("empty", !state.tiles.length);
  $("#hand").innerHTML = state.tiles.length ? state.tiles.map((id, i) => tileMarkup(id, `data-hand-index="${i}"${i === state.tiles.length - 1 ? ` data-winning="true"` : ""}`)).join("") : "<p>下の牌をタップ</p>";
  $("#meldArea").hidden = !state.melds.length;
  $("#meldArea").innerHTML = state.melds.map((meld, index) => `<div class="meld"><span>${meldNames[meld.type]}</span><div>${meldTiles(meld).map((id) => tileMarkup(id)).join("")}</div>${meld.tile[0] !== "z" && meldTiles(meld).some((id) => ["0", "5"].includes(id[1])) && (!redUsed(meld.tile[0], index) || meld.red) ? `<button class="red-toggle${meld.red ? " active" : ""}" data-red-meld="${index}">赤</button>` : ""}<button class="meld-remove" data-remove-meld="${index}">×</button></div>`).join("");
  $("#doraArea").hidden = !state.doraIndicators.length;
  $("#doraArea").innerHTML = state.doraIndicators.length ? `<span>ドラ表示牌</span><div>${state.doraIndicators.map((id, i) => tileMarkup(id, `data-remove-dora="${i}"`)).join("")}</div>` : "";
}

function updateResult() {
  const result = calculateMahjongSoulHand(state), card = $("#resultCard");
  card.className = "result-card"; $("#limitBadge").hidden = true; $("#yakuList").hidden = true;
  if (result.status === "incomplete") {
    card.classList.add("waiting"); $("#resultLabel").textContent = "手牌と副露を入力してください";
    $("#resultMain").innerHTML = `あと ${Math.max(0, result.remaining)}<span>枚</span>`; $("#resultDetail").textContent = "手牌の最後の牌を和了牌として判定します"; return;
  }
  if (result.status !== "complete") {
    card.classList.add("error"); $("#resultLabel").textContent = "判定できません"; $("#resultMain").innerHTML = "—"; $("#resultDetail").textContent = result.message; return;
  }
  const role = state.seatWind === 1 ? "親" : "子";
  $("#resultLabel").textContent = `${role}・${state.winType === "ron" ? "ロン" : "ツモ"}｜${result.yakuman ? `${result.yakuman}倍役満` : `${result.han}翻 ${result.fu}符`}`;
  $("#resultMain").innerHTML = `${format(result.totalGain)}<span>点</span>`;
  const payment = state.winType === "ron" ? `支払い ${format(result.payments.ron)}点` : state.seatWind === 1 ? `${format(result.payments.each)}点オール` : `子 ${format(result.payments.child)}点 ／ 親 ${format(result.payments.dealer)}点`;
  $("#resultDetail").textContent = payment;
  $("#yakuList").hidden = false;
  $("#yakuList").innerHTML = `<div class="score-summary"><strong>${result.yakuman ? `${result.yakuman}倍役満` : `${result.han}翻`}</strong>${result.yakuman ? "" : `<strong>${result.fu}符</strong>`}</div><div class="yaku-items">${result.yaku.map((y) => `<span>${y.name}<b>${y.value}</b></span>`).join("")}</div>`;
  if (result.limitName) { $("#limitBadge").hidden = false; $("#limitBadge").textContent = result.limitName; }
}

function update() {
  renderHand();
  document.querySelectorAll("[data-tile]").forEach((button) => { button.disabled = !canAdd(button.dataset.tile); button.dataset.count = usedCount(button.dataset.tile) || ""; });
  document.querySelectorAll("[data-field]").forEach((button) => button.classList.toggle("active", String(state[button.dataset.field]) === button.dataset.value));
  document.querySelectorAll("[data-input-mode]").forEach((button) => button.classList.toggle("active", button.dataset.inputMode === state.inputMode));
  $("#inputHint").textContent = ({ tile: "手牌を選択", chi: "チーの先頭牌を選択", pon: "ポンする牌を選択", minkan: "明槓する牌を選択", ankan: "暗槓する牌を選択", dora: "ドラ表示牌を選択" })[state.inputMode];
  const open = state.melds.some((meld) => meld.type !== "ankan");
  $("#riichi").disabled = open;
  $("#doubleRiichi").disabled = open;
  $("#ippatsu").disabled = open || (!state.riichi && !state.doubleRiichi);
  if (open) { state.riichi = false; state.doubleRiichi = false; state.ippatsu = false; $("#riichi").checked = false; $("#doubleRiichi").checked = false; $("#ippatsu").checked = false; }
  $("#honbaOutput").textContent = state.honba; $("#sticksOutput").textContent = state.sticks;
  updateResult();
}

buildPicker();
document.addEventListener("click", (event) => {
  const tile = event.target.closest("[data-tile]");
  if (tile && canAdd(tile.dataset.tile)) {
    const id = tile.dataset.tile;
    if (state.inputMode === "tile") state.tiles.push(id);
    else if (state.inputMode === "dora") state.doraIndicators.push(id);
    else { state.melds.push({ type: state.inputMode, tile: id, red: false }); state.inputMode = "tile"; }
  }
  const handTile = event.target.closest("[data-hand-index]"); if (handTile) state.tiles.splice(Number(handTile.dataset.handIndex), 1);
  const removeMeld = event.target.closest("[data-remove-meld]"); if (removeMeld) state.melds.splice(Number(removeMeld.dataset.removeMeld), 1);
  const redMeld = event.target.closest("[data-red-meld]"); if (redMeld) state.melds[Number(redMeld.dataset.redMeld)].red = !state.melds[Number(redMeld.dataset.redMeld)].red;
  const removeDora = event.target.closest("[data-remove-dora]"); if (removeDora) state.doraIndicators.splice(Number(removeDora.dataset.removeDora), 1);
  const mode = event.target.closest("[data-input-mode]"); if (mode) state.inputMode = mode.dataset.inputMode;
  const choice = event.target.closest("[data-field]");
  if (choice) {
    state[choice.dataset.field] = choice.dataset.value === "true" ? true : choice.dataset.value === "false" ? false : choice.dataset.value;
    if (choice.dataset.field === "dealer") { state.seatWind = state.dealer ? 1 : 2; $("#seatWind").value = state.seatWind; }
  }
  const step = event.target.closest("[data-step]"); if (step) state[step.dataset.step] = Math.max(0, Math.min(99, state[step.dataset.step] + Number(step.dataset.delta)));
  update();
});
$("#riichi").addEventListener("change", (e) => { state.riichi = e.target.checked; update(); });
for (const id of ["roundWind", "seatWind"]) $("#" + id).addEventListener("change", (e) => { state[id] = Number(e.target.value); if (id === "seatWind") state.dealer = state.seatWind === 1; update(); });
for (const id of ["doubleRiichi", "ippatsu", "lastTile", "afterKan"]) $("#" + id).addEventListener("change", (e) => {
  state[id] = e.target.checked;
  if (id === "doubleRiichi" && state.doubleRiichi) { state.riichi = false; $("#riichi").checked = false; }
  if (id === "lastTile" && state.lastTile) { state.afterKan = false; $("#afterKan").checked = false; }
  if (id === "afterKan" && state.afterKan) { state.lastTile = false; $("#lastTile").checked = false; }
  update();
});
$("#clearTilesButton").addEventListener("click", () => { state.tiles = []; state.melds = []; state.doraIndicators = []; state.inputMode = "tile"; update(); });
$("#resetButton").addEventListener("click", () => {
  Object.assign(state, initialState());
  for (const id of ["riichi", "doubleRiichi", "ippatsu", "lastTile", "afterKan"]) $("#" + id).checked = false;
  $("#roundWind").value = "1"; $("#seatWind").value = "2";
  update();
});
update();
