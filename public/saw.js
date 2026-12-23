(function (root) {
  "use strict";

  const DEFAULT_WEIGHTS = Object.freeze({ price: 0.4, type: 0.35, size: 0.25 });
  const TYPE_RATINGS = Object.freeze({ Tubeless: 5, "Tube Type": 3 });
  const MAX_RATING = 5;

  function normalizeWeights(weights) {
    const values = {
      price: Number(weights && weights.price),
      type: Number(weights && weights.type),
      size: Number(weights && weights.size),
    };
    if (Object.values(values).some((value) => !Number.isFinite(value) || value < 0)) {
      throw new Error("Bobot harus berupa angka nol atau lebih.");
    }
    const total = values.price + values.type + values.size;
    if (total <= 0) {
      throw new Error("Jumlah bobot harus lebih besar dari nol.");
    }
    return {
      price: values.price / total,
      type: values.type / total,
      size: values.size / total,
    };
  }

  function configuredRating(criteria, criterionKey, matcher, fallback) {
    const criterion = Array.isArray(criteria) && criteria.find((item) => item.criterionKey === criterionKey);
    if (!criterion || !Array.isArray(criterion.subcriteria)) return fallback;
    const item = criterion.subcriteria.find((subcriterion) => matcher(String(subcriterion.name || "").toLocaleLowerCase("id")));
    const rating = Number(item && item.rating);
    return Number.isFinite(rating) && rating >= 0 && rating <= MAX_RATING ? rating : fallback;
  }

  function calculate(products, preferences, weights, criteria) {
    if (!Array.isArray(products)) {
      throw new Error("Daftar produk tidak valid.");
    }
    const ring = Number(preferences && preferences.ring);
    if (![12, 13, 14, 17].includes(ring)) {
      throw new Error("Ukuran ring harus 12, 13, 14, atau 17.");
    }
    const normalizedWeights = normalizeWeights(weights || DEFAULT_WEIGHTS);
    const preferredSize = String((preferences && preferences.size) || "");
    const preferredType = String((preferences && preferences.type) || "");
    const budget = Number(preferences && preferences.budget);

    const candidates = products.filter((product) => {
      const productRing = Number(product.ring);
      const price = Number(product.price);
      return product.active !== false &&
        productRing === ring &&
        Number.isFinite(price) && price > 0 &&
        (!Number.isFinite(budget) || budget <= 0 || price <= budget);
    });
    if (candidates.length === 0) {
      return [];
    }

    const lowestPrice = Math.min(...candidates.map((product) => Number(product.price)));
    const rated = candidates.map((product) => {
      const actualTypeRating = configuredRating(
        criteria,
        "type",
        (name) => name === String(product.type).toLocaleLowerCase("id"),
        TYPE_RATINGS[product.type] || 1
      );
      const otherTypeRating = configuredRating(
        criteria,
        "type",
        (name) => name.includes("lain") || name.includes("tidak sesuai"),
        3
      );
      const typeRating = preferredType
        ? (product.type === preferredType ? actualTypeRating : otherTypeRating)
        : actualTypeRating;
      const matchedSizeRating = configuredRating(
        criteria,
        "size",
        (name) => name.includes("sesuai") || name.includes("sama"),
        MAX_RATING
      );
      const otherSizeRating = configuredRating(
        criteria,
        "size",
        (name) => name.includes("lain") || name.includes("tidak sesuai"),
        3
      );
      const sizeRating = preferredSize
        ? (product.size === preferredSize ? matchedSizeRating : otherSizeRating)
        : matchedSizeRating;
      const price = Number(product.price);
      const normalized = {
        price: lowestPrice / price,
        type: typeRating / MAX_RATING,
        size: sizeRating / MAX_RATING,
      };
      const preference = normalized.price * normalizedWeights.price +
        normalized.type * normalizedWeights.type +
        normalized.size * normalizedWeights.size;
      return {
        ...product,
        ratings: { price, type: typeRating, size: sizeRating },
        normalized,
        weighted: {
          price: normalized.price * normalizedWeights.price,
          type: normalized.type * normalizedWeights.type,
          size: normalized.size * normalizedWeights.size,
        },
        preference,
      };
    });

    return rated.sort((left, right) =>
      right.preference - left.preference ||
      Number(left.price) - Number(right.price) ||
      String(left.code).localeCompare(String(right.code))
    );
  }

  const api = Object.freeze({ DEFAULT_WEIGHTS, TYPE_RATINGS, normalizeWeights, calculate });
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  root.MasterBanSAW = api;
})(typeof globalThis !== "undefined" ? globalThis : window);
