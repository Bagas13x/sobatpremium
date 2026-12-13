import assert from 'node:assert/strict';
import test from 'node:test';
import { availableStock, fulfillStock, reserveAutoStock, returnAutoStock } from '../lib/auto-stock.js';

const fixture = () => ({
  products: [{ id: 'p1', title: 'Paket A', stock: 3, sold: 0 }, { id: 'p2', title: 'Paket B', stock: 5, sold: 0 }],
  autoStocks: { p1: ['akun1 | sandi1', 'akun2 | sandi2'] }
});

test('checkout reserves the requested text lines and updates remaining stock', () => {
  const data = fixture();
  const order = { items: [{ pid: 'p1', title: 'Paket A', qty: 1 }] };
  order.autoDelivery = reserveAutoStock(data, order.items);

  assert.deepEqual(order.autoDelivery, { p1: ['akun1 | sandi1'] });
  assert.deepEqual(data.autoStocks.p1, ['akun2 | sandi2']);
  assert.equal(data.products[0].stock, 3);
  assert.equal(availableStock(data, data.products[0]), 4);
  assert.throws(() => reserveAutoStock(data, [{ pid: 'p1', title: 'Paket A', qty: 5 }]), /tidak cukup/);
});

test('cancel restores a reservation and paid orders deliver it once in admin note', () => {
  const data = fixture();
  const canceled = { items: [{ pid: 'p1', title: 'Paket A', qty: 1 }], autoDelivery: reserveAutoStock(data, [{ pid: 'p1', title: 'Paket A', qty: 1 }]) };
  returnAutoStock(data, canceled);
  assert.equal(data.products[0].stock, 3);

  const paid = { items: [{ pid: 'p1', title: 'Paket A', qty: 3 }], autoDelivery: reserveAutoStock(data, [{ pid: 'p1', title: 'Paket A', qty: 3 }]), adminNote: '' };
  fulfillStock(data, paid);
  assert.match(paid.adminNote, /akun1 \| sandi1[\s\S]*akun2 \| sandi2/);
  assert.equal(data.products[0].stock, 2);
  assert.equal(data.products[0].sold, 3);
  assert.equal('autoDelivery' in paid, false);
});