const test = require("node:test");
const assert = require("node:assert/strict");
const { getVisibleProducts } = require("../../admin-product-visibility");

test("inactive duplicate products are hidden when an active match exists", () => {
  const active = {
    id: "active",
    collection_id: "mens-kurtas",
    name: "Light Blue Floral Embroidered Designer Groom Sherwani",
    is_active: true,
  };
  const duplicate = {
    id: "duplicate",
    collection_id: "mens-kurtas",
    name: "  light blue floral embroidered designer groom sherwani  ",
    is_active: false,
  };
  const unrelatedInactive = {
    id: "other",
    collection_id: "kids-ethnic",
    name: "Kids Sherwani",
    is_active: false,
  };

  assert.deepEqual(
    getVisibleProducts([active, duplicate, unrelatedInactive]),
    [active, unrelatedInactive],
  );
});

test("same-named products in different collections are not treated as duplicates", () => {
  const products = [
    {
      id: "active",
      collection_id: "mens-kurtas",
      name: "Classic Kurta",
      is_active: true,
    },
    {
      id: "inactive",
      collection_id: "kids-ethnic",
      name: "Classic Kurta",
      is_active: false,
    },
  ];

  assert.deepEqual(getVisibleProducts(products), products);
});
