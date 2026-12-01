(() => {
  const cartKey = "shruthis-couture.cart.v1";
  const variantUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  function hasConfiguredPrice(value) {
    const price =
      typeof value === "number"
        ? value
        : typeof value === "string" && value.trim()
          ? Number(value)
          : NaN;
    return Number.isFinite(price) && price > 0;
  }

  function canAddToBag(stock) {
    return stock == null || (Number.isInteger(stock) && stock > 0);
  }

  function hasConfirmedPurchaseDetails(item) {
    return (
      hasConfiguredPrice(item.price) &&
      Number.isInteger(item.stock) &&
      item.stock > 0
    );
  }

  function needsOwnerConfirmation(items) {
    return items.some((item) => !hasConfirmedPurchaseDetails(item));
  }

  function createWhatsAppEnquiryUrl(customerName, customerPhone, items) {
    const message = [
      "Hello Shruthi's Couture! I'm interested in the following products:",
      ...items.map((item) => {
        const options = [item.size, item.color].filter(Boolean).join(", ");
        const optionText = options ? ` (${options})` : "";
        return `- ${item.title}${optionText} × ${item.quantity} — ${formatPrice(item.price)}`;
      }),
      `Name: ${customerName}`,
      `Phone: ${customerPhone}`,
      "Please confirm the price and availability before accepting this as an order.",
    ].join("\n");
    return `https://wa.me/918019771219?text=${encodeURIComponent(message)}`;
  }

  function getCart() {
    const saved = window.localStorage.getItem(cartKey);
    if (saved === null) return [];

    let items;
    try {
      items = JSON.parse(saved);
    } catch (error) {
      throw new Error("Saved shopping bag data could not be read.", {
        cause: error,
      });
    }
    if (!Array.isArray(items)) {
      throw new Error("Saved shopping bag data has an invalid format.");
    }
    return items
      .filter((item) => {
        if (!item || typeof item !== "object") return false;
        const hasVariant = variantUuid.test(item.variantId);
        const hasProduct =
          item.variantId === null && variantUuid.test(item.productId);
        const stockIsUnknown = item.stock == null;
        return (
          (hasVariant || hasProduct) &&
          typeof item.title === "string" &&
          Number.isInteger(item.quantity) &&
          item.quantity > 0 &&
          item.quantity <= 1000 &&
          (stockIsUnknown ||
            (Number.isInteger(item.stock) && item.stock >= item.quantity)) &&
          (item.price == null || hasConfiguredPrice(item.price))
        );
      })
      .map((item) => ({
        ...item,
        price: hasConfiguredPrice(item.price) ? Number(item.price) : null,
        stock: item.stock == null ? null : item.stock,
      }));
  }

  function getCartItemKey(item) {
    return item.variantId
      ? `variant:${item.variantId}`
      : `product:${item.productId}`;
  }

  function addCartItem(items, product, selectedVariant, quantity) {
    const variants = Array.isArray(product?.variants) ? product.variants : [];
    const hasVariants = variants.length > 0;
    if (
      !product ||
      (hasVariants && !selectedVariant) ||
      (selectedVariant &&
        !variants.some((variant) => variant.id === selectedVariant.id))
    ) {
      return { ok: false, reason: "selection" };
    }

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 1000) {
      return { ok: false, reason: "quantity" };
    }

    const priceValue = hasVariants ? selectedVariant.price : product.price;
    const stock = hasVariants ? selectedVariant.stock : product.stock;
    if (!canAddToBag(stock)) {
      return { ok: false, reason: "unavailable" };
    }

    const item = {
      variantId: selectedVariant?.id || null,
      productId: product.id,
      title: product.name,
      size: selectedVariant?.size || null,
      color: selectedVariant?.color || null,
      price: hasConfiguredPrice(priceValue) ? Number(priceValue) : null,
      stock: stock == null ? null : stock,
      quantity: 0,
    };
    const key = getCartItemKey(item);
    const existing = items.find(
      (entry) => getCartItemKey(entry) === key,
    );
    const nextQuantity = (existing?.quantity || 0) + quantity;
    if (Number.isInteger(stock) && nextQuantity > stock) {
      return { ok: false, reason: "stock", available: stock };
    }

    const cartItem = { ...item, quantity: nextQuantity };
    return {
      ok: true,
      item: cartItem,
      items: [...items.filter((entry) => getCartItemKey(entry) !== key), cartItem],
    };
  }

  function saveCart(items) {
    window.localStorage.setItem(cartKey, JSON.stringify(items));
  }

  function formatPrice(value) {
    const price = hasConfiguredPrice(value) ? Number(value) : NaN;
    return Number.isFinite(price)
      ? new Intl.NumberFormat("en-IN", {
          style: "currency",
          currency: "INR",
          maximumFractionDigits: 2,
        }).format(price)
      : "Price on request";
  }

  window.CoutureStore = Object.freeze({
    getCart,
    getCartItemKey,
    addCartItem,
    saveCart,
    formatPrice,
    canAddToBag,
    hasConfirmedPurchaseDetails,
    needsOwnerConfirmation,
    createWhatsAppEnquiryUrl,
  });
})();
