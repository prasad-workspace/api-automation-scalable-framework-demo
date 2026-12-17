import { randomUUID } from 'node:crypto';
import { expect, test } from '../../src/fixtures/client.fixture';
import { expectEmptyBody, expectJsonContentType, expectStatus } from '../../src/assertions/common.assertions';
import { testDataMapping } from '../../src/data/test-data-mapping';
import { loginAndGetAuthHeaders } from '../../src/utils/authentication-setup';
import { readExcelFile } from '../../src/utils/excel-reader';
import { parseTestTags } from '../../src/utils/test-tags';
import type { RequestHeaders } from '../../shared/mock-auth';

const { fileName, sheetName } = testDataMapping.orders.delete;
const rows = await readExcelFile(fileName, sheetName);
const byId = new Map(rows.map(row => [String(row.test_ids), row]));
const getRow = (id?: string) => { const row = id ? byId.get(id) : undefined; if (!row) throw new Error(`Missing delete-order data for test ID "${id ?? 'missing'}".`); return row; };
const missingId = '00000000-0000-4000-8000-000000000001';

test.describe('Delete Order API Test Suite', () => {
  let headers: RequestHeaders;
  let orderId = missingId;
  let productId = '';
  let order: any;
  const initialStock = 10;

  test.beforeEach(async ({ client }, testInfo) => {
    const row = getRow(testInfo.annotations.find(a => a.type === 'test-id')?.description);
    const setup = String(row.setup ?? '');
    const setupHeaders = await loginAndGetAuthHeaders(client);
    const custom = row.headers && typeof row.headers === 'object' ? row.headers as RequestHeaders : {};
    headers = setup.includes('login') ? { ...setupHeaders, ...custom } : { ...custom };
    orderId = String(row.order_id ?? missingId); order = undefined; productId = '';
    if (setup.includes('seed-order')) {
      const suffix = randomUUID().replaceAll('-', '').slice(0, 12);
      const user = await client.userClient.createUser({ name: `Delete Order User ${suffix}`, email: `delete-order-${suffix}@example.test` }, { headers: setupHeaders });
      expect(user.status()).toBe(201); const userId = (await user.json()).data.id;
      const category = await client.categoryClient.createCategory({ name: `Delete Order Category ${suffix}` }, { headers: setupHeaders });
      expect(category.status()).toBe(201); const categoryId = (await category.json()).data.id;
      const product = await client.productClient.createProduct({ name: 'Delete Order Product', price: 10, stock: initialStock, categoryId }, { headers: setupHeaders });
      expect(product.status()).toBe(201); productId = (await product.json()).data.id;
      const cart = await client.cartClient.createCart({ userId, items: [{ productId, quantity: 2 }] }, { headers: setupHeaders });
      expect(cart.status()).toBe(201);
      const created = await client.orderClient.createOrder({ cartId: (await cart.json()).data.id }, { headers: setupHeaders });
      expect(created.status()).toBe(201); order = (await created.json()).data; orderId = order.id;
      if (setup.includes('seed-confirmed-order')) {
        const confirmed = await client.orderClient.updateOrder(orderId, { status: 'confirmed' }, { headers: setupHeaders });
        expect(confirmed.status()).toBe(200); order = (await confirmed.json()).data;
      }
      if (setup.includes('seed-cancelled-order')) {
        const cancelled = await client.orderClient.updateOrder(orderId, { status: 'cancelled' }, { headers: setupHeaders });
        expect(cancelled.status()).toBe(200); order = (await cancelled.json()).data;
      }
    }
  });

  for (const row of rows) {
    test(row.test_name, { tag: parseTestTags(row.test_tags), annotation: { type: 'test-id', description: String(row.test_ids) } }, async ({ client }) => {
      const response = await client.orderClient.deleteOrder(orderId, { headers });
      expectStatus(response, row.expected_status_code);
      if (response.status() === 204) {
        await expectEmptyBody(response);
        const followUp = await client.orderClient.getOrder(orderId, { headers: await loginAndGetAuthHeaders(client) });
        expectStatus(followUp, 404); expectJsonContentType(followUp);
        expect(await followUp.json()).toEqual({ error: { code: 'ORDER_NOT_FOUND', message: 'Order was not found.' } });
        const product = await client.productClient.getProduct(productId, { headers: await loginAndGetAuthHeaders(client) });
        expectStatus(product, 200); expect((await product.json()).data.stock).toBe(initialStock);
      } else {
        expectJsonContentType(response); expect(await response.json()).toEqual(JSON.parse(String(row.expected_response_body)));
        if (row.test_ids === 'API-ORDER-DELETE-002') {
          const product = await client.productClient.getProduct(productId, { headers: await loginAndGetAuthHeaders(client) });
          expectStatus(product, 200); expect((await product.json()).data.stock).toBe(initialStock - 2);
        }
      }
    });
  }
});
