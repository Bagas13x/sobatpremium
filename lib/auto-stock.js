export const hasAutoStock = (data, productId) => Object.hasOwn(data.autoStocks || {}, productId);

export function availableStock(data, product) {
  return product.stock + (hasAutoStock(data, product.id) ? (data.autoStocks[product.id] || []).length : 0);
}

export function reserveAutoStock(data, items) {
  data.autoStocks ||= {};
  const reserved = {};
  for (const item of items) {
    if (!hasAutoStock(data, item.pid)) continue;
    const stock = data.autoStocks[item.pid];
    const product = data.products.find(product => product.id === item.pid);
    if (!Array.isArray(stock) || !product || item.qty > product.stock + stock.length) {
      throw new Error(`Stok otomatis ${item.title} tidak cukup. Sisa stok: ${Array.isArray(stock) ? stock.length : 0}.`);
    }
    const autoQty = Math.min(item.qty, stock.length);
    if (!autoQty) continue;
    reserved[item.pid] ||= [];
    reserved[item.pid].push(...stock.splice(0, autoQty));
  }
  return Object.keys(reserved).length ? reserved : null;
}

export function returnAutoStock(data, order) {
  if (!order?.autoDelivery) return false;
  data.autoStocks ||= {};
  for (const [productId, items] of Object.entries(order.autoDelivery)) {
    if (!Array.isArray(items) || !items.length) continue;
    if (!hasAutoStock(data, productId)) data.autoStocks[productId] = [];
    data.autoStocks[productId] = [...items, ...data.autoStocks[productId]];
  }
  delete order.autoDelivery;
  return true;
}

export function fulfillStock(data, order) {
  const notes = [];
  const autoFulfilled = { ...(order.autoFulfilled || {}) };
  for (const item of order.items) {
    const product = data.products.find(product => product.id === item.pid);
    if (!product) continue;
    const reserved = order.autoDelivery?.[item.pid] || [];
    const autoQty = reserved.length;
    if (autoQty > item.qty) throw new Error(`Reservasi stok otomatis ${item.title} tidak valid.`);
    if (autoQty) {
      const delivered = reserved.splice(0, autoQty);
      notes.push(`Stok otomatis ${item.title}:\n${delivered.map((line, index) => `${index + 1}. ${line}`).join('\n')}`);
      autoFulfilled[item.pid] = (autoFulfilled[item.pid] || 0) + delivered.length;
    }
    product.stock = Math.max(0, product.stock - (item.qty - autoQty));
    product.sold = (product.sold || 0) + item.qty;
  }
  delete order.autoDelivery;
  if (Object.keys(autoFulfilled).length) order.autoFulfilled = autoFulfilled;
  if (notes.length) order.adminNote = [order.adminNote, ...notes].filter(Boolean).join('\n\n');
  return notes;
}