(function initializeAdminProductVisibility(root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.CoutureAdminProductVisibility = api;
})(globalThis, function createAdminProductVisibility() {
  function getIdentity(product) {
    const name = String(product?.name || "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, " ");
    return name && product?.collection_id
      ? `${product.collection_id}\u0000${name}`
      : null;
  }

  function getVisibleProducts(products) {
    const items = Array.isArray(products) ? products : [];
    const activeIdentities = new Set(
      items
        .filter((product) => product?.is_active)
        .map(getIdentity)
        .filter(Boolean),
    );

    return items.filter((product) => {
      if (product?.is_active) return true;
      const identity = getIdentity(product);
      return !identity || !activeIdentities.has(identity);
    });
  }

  return { getVisibleProducts };
});
