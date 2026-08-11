import Riichi from "riichi";

const toMpsz = (id) => `${id[1]}${id[0]}`;

export function indicatorToDora(id) {
  const suit = id[0], value = Number(id[1]);
  if (suit !== "z") return `${value === 9 ? 1 : value + 1}${suit}`;
  if (value <= 4) return `${value === 4 ? 1 : value + 1}z`;
  return `${value === 7 ? 5 : value + 1}z`;
}

function meldNotation(meld) {
  const suit = meld.tile[0], n = Number(meld.tile[1]);
  if (meld.type === "chi") {
    const digits = [n, n + 1, n + 2].map((value) => meld.red && value === 5 ? 0 : value);
    return `${digits.join("")}${suit}`;
  }
  const count = meld.type === "ankan" ? 2 : meld.type === "minkan" ? 4 : 3;
  const digits = Array(count).fill(n); if (meld.red && n === 5) digits[0] = 0;
  return `${digits.join("")}${suit}`;
}

function extras(state) {
  let value = state.doubleRiichi ? "w" : state.riichi ? "r" : "";
  if (state.ippatsu) value += "i";
  if (state.lastTile) value += "h";
  if (state.afterKan) value += "k";
  return `${value}${state.roundWind}${state.seatWind}`;
}

export function buildRiichiNotation(state) {
  const concealed = state.tiles.map(toMpsz);
  if (!concealed.length) return "";
  const win = concealed.pop();
  let notation = concealed.join("") + (state.winType === "ron" ? `+${win}` : win);
  for (const meld of state.melds) notation += `+${meldNotation(meld)}`;
  if (state.doraIndicators.length) notation += `+d${state.doraIndicators.map(indicatorToDora).join("")}`;
  return `${notation}+${extras(state)}`;
}

export function calculateMahjongSoulHand(state) {
  const expected = 14 - state.melds.length * 3;
  if (state.tiles.length !== expected) return { status: "incomplete", remaining: expected - state.tiles.length };
  const raw = new Riichi(buildRiichiNotation(state)).calc();
  if (raw.error) return { status: "invalid", message: "入力された牌の組み合わせを確認してください" };
  if (!raw.isAgari) return { status: "invalid", message: "和了形になっていません" };
  if (!raw.han && !raw.yakuman) return { status: "no-yaku", message: "和了形ですが役がありません" };
  const values = state.seatWind === 1 ? raw.oya : raw.ko;
  let payments, handPoints;
  if (state.winType === "ron") {
    const ron = values[0] + state.honba * 300; payments = { ron }; handPoints = ron;
  } else if (state.seatWind === 1) {
    const each = values[0] + state.honba * 100; payments = { each }; handPoints = each * 3;
  } else {
    const dealer = values[0] + state.honba * 100, child = values[1] + state.honba * 100;
    payments = { dealer, child }; handPoints = dealer + child * 2;
  }
  return {
    status: "complete", han: raw.han, fu: raw.fu, yakuman: raw.yakuman,
    limitName: raw.name, yaku: Object.entries(raw.yaku).map(([name, value]) => ({ name, value })),
    payments, handPoints, totalGain: handPoints + state.sticks * 1000,
    notation: buildRiichiNotation(state)
  };
}
