const fs = require("node:fs");
const path = require("node:path");
const data = require("../data.js");

const expectedRingCounts = { 12: 17, 13: 27, 14: 75, 17: 28 };
const actualRingCounts = data.products.reduce((counts, product) => {
  counts[product.ring] = (counts[product.ring] || 0) + 1;
  return counts;
}, {});
if (data.products.length !== 147 || JSON.stringify(actualRingCounts) !== JSON.stringify(expectedRingCounts)) {
  throw new Error("The product dataset does not match the verified 147-product ring distribution.");
}

function quote(value) {
  return `'${String(value).replace(/\\/g, "\\\\").replace(/'/g, "''")}'`;
}

const rows = data.products.map((product) => {
  const values = [
    quote(product.code),
    quote(product.brand),
    quote(product.name),
    quote(product.size),
    quote(product.type),
    String(Number(product.price)),
    product.active === false ? "0" : "1",
  ];
  return `  (${values.join(", ")})`;
}).join(",\n");

const sql = [
  "USE `Masterban_metro`;",
  "",
  "-- Seed katalog 147 ban dari daftar harga sumber. Aman dijalankan ulang untuk menyelaraskan data BAN-xxx.",
  "INSERT INTO products (id_product, brand, name, size, type, price, is_active)",
  "VALUES",
  rows,
  "ON DUPLICATE KEY UPDATE",
  "  brand = VALUES(brand),",
  "  name = VALUES(name),",
  "  size = VALUES(size),",
  "  type = VALUES(type),",
  "  price = VALUES(price),",
  "  is_active = VALUES(is_active);",
  "",
].join("\n");

fs.writeFileSync(path.resolve(__dirname, "..", "database_product_seed.sql"), sql, "utf8");
console.log(`Generated database_product_seed.sql with ${data.products.length} products.`);
