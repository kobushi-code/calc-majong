import test from "node:test";
import assert from "node:assert/strict";
import { buildRiichiNotation, calculateMahjongSoulHand, indicatorToDora } from "../src/riichi-adapter.js";

const base = {
  tiles: [], melds: [], doraIndicators: [], winType: "ron", riichi: false,
  doubleRiichi: false, ippatsu: false, lastTile: false, afterKan: false,
  roundWind: 1, seatWind: 2, honba: 0, sticks: 0
};
const hand = (notation) => {
  const result = [];
  for (const part of notation.split(" ")) { const suit = part.at(-1); for (const n of part.slice(0, -1)) result.push(`${suit}${n}`); }
  return result;
};

test("ドラ表示牌からドラ牌を循環込みで求める", () => {
  assert.equal(indicatorToDora("m9"), "1m");
  assert.equal(indicatorToDora("z4"), "1z");
  assert.equal(indicatorToDora("z7"), "5z");
});

test("チーとポンを含む喰い断を計算する", () => {
  const state = { ...base, tiles: hand("234s 678s 66p"), melds: [{ type: "chi", tile: "m2", red: false }, { type: "pon", tile: "p5", red: false }] };
  const result = calculateMahjongSoulHand(state);
  assert.equal(result.status, "complete");
  assert.equal(result.fu, 30);
  assert.ok(result.yaku.some((y) => y.name === "断么九"));
});

test("暗槓は門前を維持して么九牌32符", () => {
  const state = { ...base, tiles: hand("123m 456m 789p 55s"), melds: [{ type: "ankan", tile: "z1", red: false }] };
  const result = calculateMahjongSoulHand(state);
  assert.equal(result.status, "complete");
  assert.equal(result.fu, 70);
});

test("明槓は副露扱いで么九牌16符", () => {
  const state = { ...base, riichi: true, tiles: hand("123m 456m 789p 55s"), melds: [{ type: "minkan", tile: "z1", red: false }] };
  const result = calculateMahjongSoulHand(state);
  assert.equal(result.status, "complete");
  assert.equal(result.fu, 40);
  assert.ok(!result.yaku.some((y) => y.name === "立直"));
});

test("副露内の赤5とドラ表示牌を記法へ変換する", () => {
  const state = { ...base, tiles: hand("234s 678s 66p"), melds: [{ type: "chi", tile: "m3", red: true }, { type: "pon", tile: "p5", red: true }], doraIndicators: ["s9"] };
  const notation = buildRiichiNotation(state);
  assert.match(notation, /\+340m/);
  assert.match(notation, /\+055p/);
  assert.match(notation, /\+d1s/);
});

test("副露した一気通貫は1飜へ喰い下がる", () => {
  const state = { ...base, tiles: hand("456789m 234p 55s"), melds: [{ type: "chi", tile: "m1", red: false }] };
  const result = calculateMahjongSoulHand(state);
  assert.equal(result.status, "complete");
  assert.equal(result.yaku.find((y) => y.name === "一気通貫")?.value, "1飜");
});

test("30符4飜は切り上げ満貫にせず7700点", () => {
  const state = { ...base, riichi: true, tiles: hand("123456789m 23p 55s 4p") };
  const result = calculateMahjongSoulHand(state);
  assert.equal(result.status, "complete");
  assert.equal(result.han, 4);
  assert.equal(result.fu, 30);
  assert.equal(result.payments.ron, 7700);
  assert.equal(result.limitName, "");
});

test("連風牌の雀頭は4符として計算する", () => {
  const state = { ...base, riichi: true, roundWind: 1, seatWind: 1, tiles: hand("123m 456m 789p 111s 11z") };
  const result = calculateMahjongSoulHand(state);
  assert.equal(result.status, "complete");
  assert.equal(result.fu, 50);
});

test("ドラだけの手は役なしで和了不可", () => {
  const state = { ...base, tiles: hand("123m 456m 789p 123s 55z"), doraIndicators: ["z4"] };
  assert.equal(calculateMahjongSoulHand(state).status, "no-yaku");
});

test("国士無双十三面待ちは雀魂同様ダブル役満", () => {
  const state = { ...base, tiles: hand("19m 19p 19s 1234567z 1m") };
  const result = calculateMahjongSoulHand(state);
  assert.equal(result.status, "complete");
  assert.equal(result.yakuman, 2);
  assert.equal(result.payments.ron, 64000);
});

test("本場と供託を支払いと受取総額へ反映する", () => {
  const state = { ...base, riichi: true, tiles: hand("123456789m 23p 55s 4p"), honba: 2, sticks: 1 };
  const result = calculateMahjongSoulHand(state);
  assert.equal(result.payments.ron, 8300);
  assert.equal(result.totalGain, 9300);
});
