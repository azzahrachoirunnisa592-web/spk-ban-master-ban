const assert = require("node:assert/strict");
const { test } = require("node:test");
const data = require("../data.js");
const saw = require("../saw.js");

test("source dataset contains 147 unique motorcycle tire products in four rings", () => {
  assert.equal(data.products.length, 147);
  assert.equal(new Set(data.products.map((product) => product.code)).size, 147);
  assert.deepEqual(
    data.products.reduce((counts, product) => {
      counts[product.ring] = (counts[product.ring] || 0) + 1;
      return counts;
    }, {}),
    { 12: 17, 13: 27, 14: 75, 17: 28 }
  );
  assert.ok(data.products.every((product) => ["Tubeless", "Tube Type"].includes(product.type)));
});

test("SAW filters by ring, cost budget, and ranks cost plus benefit ratings", () => {
  const products = [
    { code: "BAN-001", brand: "A", name: "Exact", size: "100/80-14", ring: 14, type: "Tubeless", price: 100000 },
    { code: "BAN-002", brand: "B", name: "Other", size: "90/90-14", ring: 14, type: "Tubeless", price: 200000 },
    { code: "BAN-003", brand: "C", name: "Tube", size: "90/90-14", ring: 14, type: "Tube Type", price: 80000 },
    { code: "BAN-004", brand: "D", name: "Wrong ring", size: "100/80-17", ring: 17, type: "Tubeless", price: 50000 },
    { code: "BAN-005", brand: "E", name: "Over budget", size: "100/80-14", ring: 14, type: "Tubeless", price: 300000 },
  ];

  const ranking = saw.calculate(products, {
    ring: 14, size: "100/80-14", type: "Tubeless", budget: 200000,
  }, saw.DEFAULT_WEIGHTS);

  assert.deepEqual(ranking.map((product) => product.code), ["BAN-001", "BAN-003", "BAN-002"]);
  assert.equal(ranking[0].ratings.price, 100000);
  assert.equal(ranking[0].ratings.type, 5);
  assert.equal(ranking[0].ratings.size, 5);
  assert.equal(ranking[1].ratings.type, 3);
  assert.equal(ranking[1].ratings.size, 3);
  assert.ok(Math.abs(ranking[2].normalized.price - 0.4) < 1e-10);
  assert.ok(ranking.every((product) => product.ring === 14 && product.price <= 200000));
});

test("SAW rejects invalid weight totals and ring filters", () => {
  assert.throws(() => saw.normalizeWeights({ price: 0, type: 0, size: 0 }), /lebih besar dari nol/i);
  assert.throws(() => saw.normalizeWeights({ price: -0.1, type: 0.6, size: 0.5 }), /angka nol atau lebih/i);
  assert.throws(() => saw.calculate([], { ring: 16 }, saw.DEFAULT_WEIGHTS), /ring harus 12, 13, 14, atau 17/i);
});

test("SAW uses the saved sub-criterion ratings for type and size benefits", () => {
  const products = [
    { code: "BAN-001", brand: "A", name: "Tubeless", size: "100/80-14", ring: 14, type: "Tubeless", price: 100000 },
    { code: "BAN-002", brand: "B", name: "Tube", size: "90/90-14", ring: 14, type: "Tube Type", price: 100000 },
  ];
  const criteria = [
    { criterionKey: "type", subcriteria: [{ name: "Tubeless", rating: 1 }, { name: "Tube Type", rating: 5 }] },
    { criterionKey: "size", subcriteria: [{ name: "Ukuran sesuai pilihan", rating: 4 }, { name: "Ukuran lain pada ring sama", rating: 2 }] },
  ];
  const ranking = saw.calculate(products, { ring: 14, size: "100/80-14", type: "", budget: null }, saw.DEFAULT_WEIGHTS, criteria);

  assert.equal(ranking.find((item) => item.code === "BAN-001").ratings.type, 1);
  assert.equal(ranking.find((item) => item.code === "BAN-001").ratings.size, 4);
  assert.equal(ranking.find((item) => item.code === "BAN-002").ratings.type, 5);
  assert.equal(ranking.find((item) => item.code === "BAN-002").ratings.size, 2);
});
