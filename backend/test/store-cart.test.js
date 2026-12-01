const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const storeDataSource = fs.readFileSync(
  path.join(__dirname, "../../store-data.js"),
  "utf8",
);

function createStore(savedCart) {
  let saved = JSON.stringify(savedCart);
  const storage = {
    getItem() {
      return saved;
    },
    setItem(key, value) {
      saved = value;
    },
  };
  const context = { window: { localStorage: storage } };
  vm.runInNewContext(storeDataSource, context);
  return context.window.CoutureStore;
}

test("saved product-only cart items are accepted when price and stock are valid", () => {
  const store = createStore([
    {
      variantId: null,
      productId: "22222222-2222-4222-8222-222222222222",
      title: "Variantless dress",
      price: 1800,
      stock: 3,
      quantity: 2,
    },
  ]);
  const [item] = store.getCart();

  assert.equal(item.title, "Variantless dress");
  assert.equal(store.getCartItemKey(item), "product:22222222-2222-4222-8222-222222222222");
  assert.equal(store.hasConfirmedPurchaseDetails(item), true);
});

test("saved product-only items with missing price and stock remain in the bag for enquiry", () => {
  const store = createStore([
    {
      variantId: null,
      productId: "22222222-2222-4222-8222-222222222222",
      title: "Unpriced dress",
      price: null,
      stock: null,
      quantity: 1,
    },
  ]);
  const [item] = store.getCart();

  assert.equal(item.price, null);
  assert.equal(item.stock, null);
  assert.equal(store.formatPrice(item.price), "Price on request");
  assert.equal(store.hasConfirmedPurchaseDetails(item), false);
  assert.equal(store.needsOwnerConfirmation([item]), true);
});

test("saved variant items with unknown price and stock remain available for enquiry", () => {
  const store = createStore([
    {
      variantId: "33333333-3333-4333-8333-333333333333",
      productId: "22222222-2222-4222-8222-222222222222",
      title: "Variant dress",
      size: null,
      color: null,
      price: null,
      stock: null,
      quantity: 1,
    },
  ]);
  const [item] = store.getCart();

  assert.equal(item.size, null);
  assert.equal(item.color, null);
  assert.equal(store.canAddToBag(item.stock), true);
  assert.equal(store.needsOwnerConfirmation([item]), true);
});

test("unknown stock can be added but known zero stock cannot", () => {
  const store = createStore([]);

  assert.equal(store.canAddToBag(null), true);
  assert.equal(store.canAddToBag(undefined), true);
  assert.equal(store.canAddToBag(2), true);
  assert.equal(store.canAddToBag(0), false);
});

test("Add to Bag stores unpriced variantless products for an owner enquiry", () => {
  const store = createStore([]);
  const product = {
    id: "22222222-2222-4222-8222-222222222222",
    name: "Unpriced dress",
    price: null,
    stock: null,
  };

  const result = store.addCartItem([], product, null, 2);

  assert.equal(result.ok, true);
  assert.equal(result.item.price, null);
  assert.equal(result.item.stock, null);
  assert.equal(result.item.quantity, 2);
  assert.equal(store.needsOwnerConfirmation(result.items), true);
});

test("Add to Bag accepts variant options whose price and stock need confirmation", () => {
  const store = createStore([]);
  const variant = {
    id: "33333333-3333-4333-8333-333333333333",
    size: null,
    color: null,
    price: null,
    stock: null,
  };
  const product = {
    id: "22222222-2222-4222-8222-222222222222",
    name: "Option dress",
    variants: [variant],
  };

  const result = store.addCartItem([], product, variant, 1);

  assert.equal(result.ok, true);
  assert.equal(result.item.variantId, variant.id);
  assert.equal(result.item.size, null);
  assert.equal(result.item.color, null);
  assert.equal(store.needsOwnerConfirmation(result.items), true);
});

test("Add to Bag accepts configured variantless products for normal checkout", () => {
  const store = createStore([]);
  const product = {
    id: "22222222-2222-4222-8222-222222222222",
    name: "Priced dress",
    price: 1800,
    stock: 3,
    variants: [],
  };

  const result = store.addCartItem([], product, null, 1);

  assert.equal(result.ok, true);
  assert.equal(result.item.variantId, null);
  assert.equal(result.item.price, 1800);
  assert.equal(result.item.stock, 3);
  assert.equal(store.needsOwnerConfirmation(result.items), false);
});

test("Add to Bag keeps configured variant selection and purchase details", () => {
  const store = createStore([]);
  const variant = {
    id: "33333333-3333-4333-8333-333333333333",
    size: "M",
    color: "Blue",
    price: 1800,
    stock: 3,
  };
  const product = {
    id: "22222222-2222-4222-8222-222222222222",
    name: "Priced dress",
    variants: [variant],
  };

  const result = store.addCartItem([], product, variant, 1);

  assert.equal(result.ok, true);
  assert.equal(result.item.variantId, variant.id);
  assert.equal(result.item.size, "M");
  assert.equal(result.item.color, "Blue");
  assert.equal(result.item.price, 1800);
  assert.equal(result.item.stock, 3);
  assert.equal(store.needsOwnerConfirmation(result.items), false);
});

test("Add to Bag rejects known out-of-stock selections", () => {
  const store = createStore([]);
  const product = {
    id: "22222222-2222-4222-8222-222222222222",
    name: "Sold out dress",
    price: 1800,
    stock: 0,
    variants: [],
  };

  assert.equal(store.addCartItem([], product, null, 1).reason, "unavailable");
});

test("configured product and variant details remain ready for order checkout", () => {
  const store = createStore([]);
  const product = {
    variantId: null,
    productId: "22222222-2222-4222-8222-222222222222",
    title: "Priced dress",
    price: 1800,
    stock: 3,
    quantity: 1,
  };
  const variant = {
    variantId: "33333333-3333-4333-8333-333333333333",
    productId: "22222222-2222-4222-8222-222222222222",
    title: "Priced dress",
    price: 1800,
    stock: 3,
    quantity: 1,
  };

  assert.equal(store.hasConfirmedPurchaseDetails(product), true);
  assert.equal(store.hasConfirmedPurchaseDetails(variant), true);
  assert.equal(store.needsOwnerConfirmation([product, variant]), false);
});

test("WhatsApp enquiry includes product, selection, price request, and customer details", () => {
  const store = createStore([]);
  const url = new URL(
    store.createWhatsAppEnquiryUrl("A Customer", "+919876543210", [
      {
        title: "Embroidery Dress",
        size: "M",
        color: "Blue",
        price: null,
        quantity: 2,
      },
    ]),
  );
  const message = url.searchParams.get("text");

  assert.equal(`${url.origin}${url.pathname}`, "https://wa.me/918019771219");
  assert.match(message, /Embroidery Dress \(M, Blue\) × 2 — Price on request/);
  assert.match(message, /Name: A Customer/);
  assert.match(message, /Phone: \+919876543210/);
  assert.match(message, /confirm the price and availability/);
  assert.doesNotMatch(message, /placed order/);
});

test("saved items with known stock below the selected quantity are rejected", () => {
  const store = createStore([
    {
      variantId: null,
      productId: "22222222-2222-4222-8222-222222222222",
      title: "Limited dress",
      price: null,
      stock: 1,
      quantity: 2,
    },
  ]);

  assert.equal(store.getCart().length, 0);
});

test("clearing the bag persists an empty cart for the next page load", () => {
  const store = createStore([
    {
      variantId: null,
      productId: "22222222-2222-4222-8222-222222222222",
      title: "Bag item",
      price: null,
      stock: null,
      quantity: 1,
    },
  ]);

  store.saveCart([]);

  assert.equal(store.getCart().length, 0);
});
