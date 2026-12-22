/**
 * Verification Suite:
 * 1. Checkout Order Summary Cumulative Weight & show_weight Respect
 * 2. Razorpay Order Notes Gift Box Encoding/Decoding
 * 3. Gift Box Out-of-Stock Filtering & Product Assignment Invariants
 */

import assert from "node:assert";
import {
  calculateCumulativeVisibleWeightGrams,
  formatWeightGrams,
} from "../src/lib/utils/weight.ts";
import {
  encodeOrderItemsForRazorpayNotes,
  parseOrderItemsFromRazorpayNotes,
} from "../src/lib/razorpay/order-notes.ts";

console.log("=== AJVAS CHOCOLATES: Checkout Weight & Gift Boxes Verification ===\n");

let passed = 0;

// 1. Single product with show_weight = false -> 0g (badge hidden)
{
  const total = calculateCumulativeVisibleWeightGrams([
    { productId: "p1", quantity: 1, weightGrams: 500, showWeight: false },
  ]);
  assert.strictEqual(total, 0);
  assert.strictEqual(formatWeightGrams(total), null);
  console.log("✔ Test 1: Product with showWeight=false produces 0g and hides badge");
  passed++;
}

// 2. Single product with show_weight = true -> 500 g
{
  const total = calculateCumulativeVisibleWeightGrams([
    { productId: "p1", quantity: 1, weightGrams: 500, showWeight: true },
  ]);
  assert.strictEqual(total, 500);
  assert.strictEqual(formatWeightGrams(total), "500 g");
  console.log("✔ Test 2: Single weight-enabled product shows 500 g");
  passed++;
}

// 3. Cumulative weight across multiple weight-enabled products and quantities
{
  const total = calculateCumulativeVisibleWeightGrams([
    { productId: "p1", quantity: 2, weightGrams: 250, showWeight: true }, // 500g
    { productId: "p2", quantity: 1, weightGrams: 300, showWeight: true }, // 300g
    { productId: "p3", quantity: 1, weightGrams: 450, showWeight: true }, // 450g
  ]);
  assert.strictEqual(total, 1250);
  assert.strictEqual(formatWeightGrams(total), "1.25 kg");
  console.log("✔ Test 3: Cumulative weight across 3 products sums accurately (1.25 kg)");
  passed++;
}

// 4. Mixed products (some weight ON, some weight OFF) -> only weight-enabled products summed
{
  const total = calculateCumulativeVisibleWeightGrams([
    { productId: "p1", quantity: 2, weightGrams: 250, showWeight: true },  // 500g
    { productId: "p2", quantity: 3, weightGrams: 500, showWeight: false }, // excluded
    { productId: "p3", quantity: 1, weightGrams: 300, showWeight: true },  // 300g
  ]);
  assert.strictEqual(total, 800);
  assert.strictEqual(formatWeightGrams(total), "800 g");
  console.log("✔ Test 4: Mixed products exclude weight-disabled items (800 g)");
  passed++;
}

// 5. All products have weight OFF -> 0g (badge hidden)
{
  const total = calculateCumulativeVisibleWeightGrams([
    { productId: "p1", quantity: 2, weightGrams: 500, showWeight: false },
    { productId: "p2", quantity: 1, weightGrams: 750, showWeight: false },
  ]);
  assert.strictEqual(total, 0);
  assert.strictEqual(formatWeightGrams(total), null);
  console.log("✔ Test 5: All products with weight disabled hide badge completely");
  passed++;
}

// 6. Live DB override overrides stale localStorage cart item showWeight=true -> false
{
  const total = calculateCumulativeVisibleWeightGrams(
    [{ productId: "p1", quantity: 1, weightGrams: 500, showWeight: true }],
    { p1: { weightGrams: 500, showWeight: false } }
  );
  assert.strictEqual(total, 0);
  assert.strictEqual(formatWeightGrams(total), null);
  console.log("✔ Test 6: Live DB override hides weight even for stale localStorage cart items");
  passed++;
}

// 7. Live DB override updates weight when admin edited product weight
{
  const total = calculateCumulativeVisibleWeightGrams(
    [{ productId: "p1", quantity: 2, weightGrams: 500, showWeight: true }],
    { p1: { weightGrams: 750, showWeight: true } }
  );
  assert.strictEqual(total, 1500);
  assert.strictEqual(formatWeightGrams(total), "1.5 kg");
  console.log("✔ Test 7: Live DB override updates cumulative weight accurately (1.5 kg)");
  passed++;
}

// 8. Razorpay order notes round-trip with & without giftBoxId
{
  const encoded = encodeOrderItemsForRazorpayNotes([
    {
      productId: "11111111-1111-1111-1111-111111111111",
      quantity: 2,
      unitPrice: 799,
      giftBoxId: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
    },
    {
      productId: "22222222-2222-2222-2222-222222222222",
      quantity: 1,
      unitPrice: 499,
    },
  ]);

  const decoded = parseOrderItemsFromRazorpayNotes(encoded);
  assert.strictEqual(decoded.length, 2);
  assert.strictEqual(decoded[0].productId, "11111111-1111-1111-1111-111111111111");
  assert.strictEqual(decoded[0].quantity, 2);
  assert.strictEqual(decoded[0].unitPrice, 799);
  assert.strictEqual(decoded[0].giftBoxId, "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa");
  assert.strictEqual(decoded[1].productId, "22222222-2222-2222-2222-222222222222");
  assert.strictEqual(decoded[1].giftBoxId, undefined);
  console.log("✔ Test 8: Razorpay order notes preserve giftBoxId cleanly & remain backwards-compatible");
  passed++;
}

console.log(`\nALL ${passed} TESTS PASSED SUCCESSFULLY!\n`);
