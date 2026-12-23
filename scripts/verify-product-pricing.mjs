import assert from "node:assert/strict";
import {
  calculateSellingPrice,
  deriveFixedDiscountFromSellingPrice,
  getDiscountedPriceOrUndefined,
  hasActiveDiscount,
} from "../src/lib/utils/pricing.ts";

console.log("Running product pricing verification tests...");

// 1. Exact selling price preservation (previously drifted 4999 -> 5000 via 9.1% rounding)
{
  const originalPrice = 5500;
  const targetSelling = 4999;
  const { discountType, discountValue } = deriveFixedDiscountFromSellingPrice(
    originalPrice,
    targetSelling
  );
  assert.equal(discountType, "fixed", "Expected fixed discount type for exact selling price");
  assert.equal(discountValue, 501, "Expected exact rupee discount 501");

  const roundTripped = calculateSellingPrice(originalPrice, discountType, discountValue);
  assert.equal(
    roundTripped,
    4999,
    `Expected selling price 4999 after save/reload, got ${roundTripped}`
  );
  assert.equal(hasActiveDiscount(originalPrice, discountType, discountValue), true);
  assert.equal(getDiscountedPriceOrUndefined(originalPrice, discountType, discountValue), 4999);
}

// 2. Other high-value hampers that previously suffered 1-decimal percentage rounding drift
for (const [orig, target] of [
  [3500, 2999],
  [4500, 3999],
  [5500, 4999],
  [10000, 9999],
  [12000, 11997],
  [600, 499],
  [900, 799],
]) {
  const { discountType, discountValue } = deriveFixedDiscountFromSellingPrice(orig, target);
  const actual = calculateSellingPrice(orig, discountType, discountValue);
  assert.equal(
    actual,
    target,
    `Round-trip failed for ${orig} -> ${target}: got ${actual} (${discountType} ${discountValue})`
  );
}

// 3. Explicit percentage discount still works accurately
{
  assert.equal(calculateSellingPrice(5500, "percentage", 10), 4950);
  assert.equal(calculateSellingPrice(2000, "percentage", 10), 1800);
  assert.equal(calculateSellingPrice(5500, "percentage", 100), 0);
  assert.equal(calculateSellingPrice(5500, "percentage", 150), 0);
}

// 4. Selling price equal to or above original price clears discount
{
  assert.deepEqual(deriveFixedDiscountFromSellingPrice(5500, 5500), {
    discountType: "none",
    discountValue: 0,
  });
  assert.deepEqual(deriveFixedDiscountFromSellingPrice(5500, 6000), {
    discountType: "none",
    discountValue: 0,
  });
  assert.equal(hasActiveDiscount(5500, "none", 0), false);
  assert.equal(getDiscountedPriceOrUndefined(5500, "none", 0), undefined);
}

// 5. Edge cases (zero, negative, oversized fixed discount)
{
  assert.equal(calculateSellingPrice(5500, "fixed", 6000), 0);
  assert.equal(calculateSellingPrice(5500, "fixed", 0), 5500);
  assert.equal(calculateSellingPrice(5500, "fixed", -100), 5500);
  assert.equal(calculateSellingPrice(0, "fixed", 100), 0);
}

console.log("All product pricing verification tests PASSED!");
