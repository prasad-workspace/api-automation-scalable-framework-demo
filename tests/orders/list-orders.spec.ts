import { randomUUID } from 'node:crypto';
import { expect, test } from '../../src/fixtures/client.fixture';
import { expectJsonContentType, expectStatus, expectTimestamp } from '../../src/assertions/common.assertions';
import { testDataMapping } from '../../src/data/test-data-mapping';
import { loginAndGetAuthHeaders } from '../../src/utils/authentication-setup';
import { readExcelFile } from '../../src/utils/excel-reader';
import { parseTestTags } from '../../src/utils/test-tags';
import type { RequestHeaders } from '../../shared/mock-auth';

const { fileName, sheetName } = testDataMapping.orders.list;
const rows = await readExcelFile(fileName, sheetName);
const byId = new Map(rows.map(row => [String(row.test_ids), row]));
const getRow = (id?: string) => { const row = id ? byId.get(id) : undefined; if (!row) throw new Error(`Missing list-orders data for test ID "${id ?? 'missing'}".`); return row; };
const idPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

test.describe('List Orders API Test Suite', () => {
  let headers: RequestHeaders;
  let query: { page?: string | number; limit?: string | number };
  let seeded = false;
  let expectEmpty = false;

  test.beforeEach(async ({ client }, testInfo) => {
    const row = getRow(testInfo.annotations.find(a => a.type === 'test-id')?.description);
    const setup = String(row.setup ?? '');
    const setupHeaders = await loginAndGetAuthHeaders(client);
    const custom = row.headers && typeof row.headers === 'object' ? row.headers as RequestHeaders : {};
    headers = setup.includes('login') ? { ...setupHeaders, ...custom } : { ...custom };
    const pageValue = row.page === undefined || row.page === '' ? undefined : String(row.page);
    const limitValue = row.limit === undefined || row.limit === '' ? undefined : String(row.limit);
    const page = pageValue === undefined ? undefined : /^\d+$/.test(pageValue) ? Number(pageValue) : pageValue;
    const limit = limitValue === undefined ? undefined : /^\d+$/.test(limitValue) ? Number(limitValue) : limitValue;
    query = { ...(page !== undefined && { page }), ...(limit !== undefined && { limit }) };
    seeded = setup.includes('seed-orders');
    expectEmpty = page === 100000;
    if (seeded) {
      const suffix = randomUUID().replaceAll('-', '').slice(0, 12);
      const user = await client.userClient.createUser({ name: `List Order User ${suffix}`, email: `list-order-${suffix}@example.test` }, { headers: setupHeaders });
      expect(user.status()).toBe(201); const userId = (await user.json()).data.id;
      const category = await client.categoryClient.createCategory({ name: `List Order Category ${suffix}` }, { headers: setupHeaders });
      expect(category.status()).toBe(201); const categoryId = (await category.json()).data.id;
      const product = await client.productClient.createProduct({ name: 'List Order Product', price: 4.5, stock: 50, categoryId }, { headers: setupHeaders });
      expect(product.status()).toBe(201); const productId = (await product.json()).data.id;
      for (let i = 0; i < 7; i++) {
        const cart = await client.cartClient.createCart({ userId, items: [{ productId, quantity: 1 }] }, { headers: setupHeaders });
        expect(cart.status()).toBe(201);
        const order = await client.orderClient.createOrder({ cartId: (await cart.json()).data.id }, { headers: setupHeaders });
        expect(order.status()).toBe(201);
      }
    }
  });

  for (const row of rows) {
    test(row.test_name, { tag: parseTestTags(row.test_tags), annotation: { type: 'test-id', description: String(row.test_ids) } }, async ({ client }) => {
      const response = await client.orderClient.listOrders({ headers, params: query });
      expectStatus(response, row.expected_status_code); expectJsonContentType(response);
      const body = await response.json();
      if (response.status() === 200) {
        const page = Number(query.page ?? 1); const limit = Number(query.limit ?? 5);
        expect(body).toEqual({ data: expect.any(Array), pagination: { page, limit, total: expect.any(Number), totalPages: expect.any(Number) } });
        expect(body.pagination.totalPages).toBe(Math.ceil(body.pagination.total / limit));
        expect(body.data.length).toBeLessThanOrEqual(limit);
        if (expectEmpty) { expect(body.data).toEqual([]); expect(body.pagination.totalPages).toBeLessThan(page); }
        for (const order of body.data) {
          expect(order).toEqual({ id: expect.stringMatching(idPattern), userId: expect.stringMatching(idPattern), items: expect.any(Array), total: expect.any(Number), status: expect.stringMatching(/^(pending|confirmed|cancelled)$/), createdAt: expect.any(String), updatedAt: expect.any(String) });
          expect(order.items.length).toBeGreaterThan(0);
          let total = 0;
          for (const item of order.items) {
            expect(item).toEqual({ productId: expect.stringMatching(idPattern), name: expect.any(String), quantity: expect.any(Number), unitPrice: expect.any(Number), lineTotal: expect.any(Number) });
            expect(Number.isInteger(item.quantity)).toBe(true); expect(item.quantity).toBeGreaterThan(0);
            expect(item.lineTotal).toBe(item.quantity * item.unitPrice); total += item.lineTotal;
          }
          expect(order.total).toBe(total); expectTimestamp(order.createdAt); expectTimestamp(order.updatedAt);
        }
      } else {
        expect(body).toEqual(JSON.parse(String(row.expected_response_body)));
      }
    });
  }
});
