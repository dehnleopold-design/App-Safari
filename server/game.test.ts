import { test } from "node:test";
import assert from "node:assert/strict";
import { QUESTIONS } from "./questions.ts";
import { compileQuestion, matchAnswer, normalizeVariants } from "./match.ts";
import { buildBank, RarityStore, tierForShare } from "./rarity.ts";
import { judge } from "./judge.ts";
import { scoreRound } from "./lobby.ts";

const q = (id: string) => compileQuestion(QUESTIONS.find((x) => x.id === id)!);
const canon = (id: string, input: string) => {
  const cq = q(id);
  const i = matchAnswer(cq, input);
  return i === null ? null : cq.answers[i].canonical;
};

test("Normalisierung: Umlaute, Akzente, Artikel", () => {
  assert.ok(normalizeVariants("Österreich").includes("oesterreich"));
  assert.ok(normalizeVariants("Österreich").includes("osterreich"));
  assert.ok(normalizeVariants("Der Sturm").includes("sturm"));
  assert.ok(normalizeVariants("Côte d'Ivoire").includes("cote d ivoire"));
});

test("Exakte Treffer und Aliasse", () => {
  assert.equal(canon("eu-members", "oesterreich"), "Österreich");
  assert.equal(canon("eu-members", "Osterreich"), "Österreich");
  assert.equal(canon("eu-members", "holland"), "Niederlande");
  assert.equal(canon("dinosaurs", "T-Rex"), "Tyrannosaurus");
  assert.equal(canon("dinosaurs", "trex"), "Tyrannosaurus");
  assert.equal(canon("programming-languages", "C#"), "C#");
  assert.equal(canon("programming-languages", "c++"), "C++");
  assert.equal(canon("programming-languages", "C"), "C");
  assert.equal(canon("programming-languages", "HTML"), null);
});

test("Fuzzy: Tippfehler ja, ähnliche falsche Antworten nein", () => {
  assert.equal(canon("africa-countries", "Madagaskr"), "Madagaskar");
  assert.equal(canon("eu-members", "Daenmark"), "Dänemark");
  assert.equal(canon("asia-countries", "Iran"), "Iran");
  assert.equal(canon("asia-countries", "Irak"), "Irak");
  assert.equal(canon("africa-countries", "Niger"), "Niger");
  assert.equal(canon("eu-members", "Schweiz"), null);
  assert.equal(canon("dinosaurs", "Pteranodon"), null);
});

test("Pool-Integrität: keine Alias-Kollisionen zwischen verschiedenen Antworten", () => {
  const problems: string[] = [];
  for (const def of QUESTIONS) {
    const owner = new Map<string, string>();
    const seen = new Set<string>();
    for (const entry of def.answers) {
      const [canonical, ...aliases] = entry.split("|");
      const ck = normalizeVariants(canonical)[0];
      if (seen.has(ck)) problems.push(`${def.id}: doppelt ${canonical}`);
      seen.add(ck);
      for (const name of [canonical, ...aliases]) {
        for (const k of normalizeVariants(name)) {
          const prev = owner.get(k);
          if (prev && prev !== canonical) problems.push(`${def.id}: "${k}" bei ${prev} und ${canonical}`);
          owner.set(k, canonical);
        }
      }
    }
    if (def.answers.length < 10) problems.push(`${def.id}: nur ${def.answers.length} Antworten`);
  }
  assert.deepEqual(problems, []);
});

test("Pool-Integrität: jeder Kanon matcht auf sich selbst", () => {
  for (const def of QUESTIONS) {
    const cq = compileQuestion(def);
    for (const a of cq.answers) {
      const i = matchAnswer(cq, a.canonical);
      assert.equal(i === null ? null : cq.answers[i].canonical, a.canonical, `${def.id}: ${a.canonical}`);
    }
  }
});

test("Seltenheit: Prior, Stufen und Lernen aus Antworten", () => {
  const bank = buildBank();
  const store = new RarityStore(bank, ":memory:");
  const cq = bank.byId.get("eu-members")!;
  const top = judge(store, cq, "Deutschland").judgement;
  const rare = judge(store, cq, "Malta").judgement;
  assert.ok(top.share! > rare.share!);
  assert.equal(top.tier, "mainstream");
  assert.ok(rare.points > top.points);
  const before = store.share("eu-members", rare.share === null ? 0 : cq.exact.get("malta")!);
  for (let i = 0; i < 50; i++) store.record("eu-members", cq.exact.get("malta")!);
  assert.ok(store.share("eu-members", cq.exact.get("malta")!) > before);
  assert.equal(tierForShare(0.005), "outlier");
  assert.equal(tierForShare(0.2), "mainstream");
});

test("Lobby-Wertung: Duplikate löschen sich, seltenste Antwort gewinnt", () => {
  const shares: Record<string, number> = { a: 0.3, b: 0.02, c: 0.08 };
  const idx: Record<string, number> = { a: 0, b: 1, c: 2 };
  const fake = (input: string) =>
    input in shares
      ? {
          index: idx[input],
          judgement: {
            input, correct: true, matched: input, share: shares[input],
            tier: tierForShare(shares[input]), points: 10,
          },
        }
      : { index: null, judgement: { input, correct: false, matched: null, share: null, tier: null, points: 0 } };

  const res = scoreRound(
    [
      { id: "1", name: "A", input: "b" },
      { id: "2", name: "B", input: "b" },
      { id: "3", name: "C", input: "c" },
      { id: "4", name: "D", input: "a" },
      { id: "5", name: "E", input: "xyz" },
    ],
    fake,
  );
  const by = Object.fromEntries(res.map((r) => [r.playerId, r]));
  assert.equal(by["1"].duplicate, true);
  assert.equal(by["1"].total, 0);
  assert.equal(by["3"].winner, true);
  assert.equal(by["3"].total, 30);
  assert.equal(by["4"].winner, false);
  assert.equal(by["5"].total, 0);
  assert.equal(res[0].playerId, "3");
});
