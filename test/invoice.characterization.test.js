var test = require('node:test');
var assert = require('node:assert/strict');

var pricing = require('../lib/pricing');
var invoice = require('../lib/invoice');

function item(overrides) {
  var defaults = {
    id: 1,
    sku: 'RICE-001',
    name: 'Rice',
    hsn: '1006',
    price: 1000,
    qty: 1
  };

  return Object.assign(defaults, overrides || {});
}

test('invoice uses the billed HSN GST slab and coupon total', function () {
  var items = [item()];
  var billed = pricing.computeTotals(items, 'SAVE10');
  var figures = invoice.computeInvoiceFigures({
    items: items,
    coupon: 'SAVE10',
    total: billed.total
  });

  assert.deepEqual(billed, {
    subtotal: 1000,
    discount: 100,
    taxable: 900,
    tax: 45,
    cgst: 22.5,
    sgst: 22.5,
    total: 945,
    lines: [{
      id: 1,
      name: 'Rice',
      hsn: '1006',
      gstPercent: 5,
      gross: 1000,
      discount: 100,
      taxable: 900,
      tax: 45,
      net: 945
    }]
  });

  assert.deepEqual(figures, {
    subtotal: 1000,
    discount: 100,
    tax: 45,
    cgst: 22.5,
    sgst: 22.5,
    total: 945,
    rows: [{
      name: 'Rice',
      sku: 'RICE-001',
      hsn: '1006',
      qty: 1,
      price: 1000,
      gstPercent: 5,
      line: 1000,
      lineTax: 45
    }]
  });
});

test('invoice applies percentage coupon caps before calculating GST', function () {
  var items = [item({ price: 5000 })];
  var billed = pricing.computeTotals(items, 'SAVE10');
  var figures = invoice.computeInvoiceFigures({
    items: items,
    coupon: 'SAVE10',
    total: billed.total
  });

  assert.equal(billed.discount, 150);
  assert.equal(billed.tax, 242.5);
  assert.equal(billed.total, 5092.5);

  assert.equal(figures.discount, 150);
  assert.equal(figures.tax, 242.5);
  assert.equal(figures.total, 5092.5);
});

test('rendered invoice displays the billed GST total without a reconciliation notice', function () {
  var items = [item()];
  var billed = pricing.computeTotals(items, 'SAVE10');
  var html = invoice.render({
    id: 42,
    date: '01/01/2022',
    customer: 'Characterization Customer',
    paymentMode: 'cash',
    status: 'completed',
    items: items,
    coupon: 'SAVE10',
    total: billed.total
  });

  assert.match(html, /CGST \+ SGST \(Total GST\)<\/td><td class="r">₹45\.00/);
  assert.match(html, /Invoice Total<\/td><td class="r">₹945\.00/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice:/);
});
