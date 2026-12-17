import { randomUUID } from 'node:crypto';
import { expect, test } from '../../src/fixtures/client.fixture';
import { expectJsonContentType, expectStatus, expectTimestamp } from '../../src/assertions/common.assertions';
import { testDataMapping } from '../../src/data/test-data-mapping';
import { loginAndGetAuthHeaders } from '../../src/utils/authentication-setup';
import { readExcelFile } from '../../src/utils/excel-reader';
import { parseTestTags } from '../../src/utils/test-tags';
import type { RequestHeaders } from '../../shared/mock-auth';

const { fileName, sheetName } = testDataMapping.orders.get;
const rows = await readExcelFile(fileName, sheetName);
const byId = new Map(rows.map(row => [String(row.test_ids), row]));
const getRow = (id?: string) => { const row = id ? byId.get(id) : undefined; if (!row) throw new Error(`Missing get-order data for test ID "${id ?? 'missing'}".`); return row; };
const missingId = '00000000-0000-4000-8000-000000000001';

test.describe('Get Order API Test Suite', () => {
  let headers: RequestHeaders;
  let orderId = missingId;
  let userId = '';
  let productId = '';
  let order: any;

  test.beforeEach(async ({ client }, testInfo) => {
    const row = getRow(testInfo.annotations.find(a => a.type === 'test-id')?.description);
    const setup = String(row.setup ?? '');
    const setupHeaders = await loginAndGetAuthHeaders(client);
    const custom = row.headers && typeof row.headers === 'object' ? row.headers as RequestHeaders : {};
    headers = setup.includes('login') ? { ...setupHeaders, ...custom } : { ...custom };
    orderId = String(row.order_id ?? missingId);
    order = undefined;
    if (setup.includes('seed-order')) {
      const suffix = randomUUID().replaceAll('-', '').slice(0, 12);
      const user = await client.userClient.createUser({ name: `Get Order User ${suffix}`, email: `get-order-${suffix}@example.test` }, { headers: setupHeaders });
      expect(user.status()).toBe(201); userId = (await user.json()).data.id;
      const category = await client.categoryClient.createCategory({ name: `Get Order Category ${suffix}` }, { headers: setupHeaders });
      expect(category.status()).toBe(201); const categoryId = (await category.json()).data.id;
      const product = await client.productClient.createProduct({ name: 'Order Product', price: 12.5, stock: 10, categoryId }, { headers: setupHeaders });
      expect(product.status()).toBe(201); productId = (await product.json()).data.id;
      const cart = await client.cartClient.createCart({ userId, items: [{ productId, quantity: 2 }] }, { headers: setupHeaders });
      expect(cart.status()).toBe(201);
      const created = await client.orderClient.createOrder({ cartId: (await cart.json()).data.id }, { headers: setupHeaders });
      expect(created.status()).toBe(201); order = (await created.json()).data; orderId = order.id;
      if (setup.includes('update-product')) {
        const changed = await client.productClient.patchProduct(productId, { name: 'Changed Product Name', price: 99 }, { headers: setupHeaders });
        expect(changed.status()).toBe(200);
      }
    }
  });

  for (const row of rows) {
    test(row.test_name, { tag: parseTestTags(row.test_tags), annotation: { type: 'test-id', description: String(row.test_ids) } }, async ({ client }) => {
      const response = await client.orderClient.getOrder(orderId, { headers });
      expectStatus(response, row.expected_status_code); expectJsonContentType(response);
      const body = await response.json();
      if (response.status() === 200) {
        const expected = JSON.parse(String(row.expected_response_body).replaceAll('<user_id>', userId).replaceAll('<product_id>', productId));
        expect(body).toEqual({ data: { ...expected.data, id: order.id, createdAt: expect.any(String), updatedAt: expect.any(String) } });
        expectTimestamp(body.data.createdAt); expectTimestamp(body.data.updatedAt);
        if (row.test_ids === 'API-ORDER-GET-002') {
          expect(body.data.items[0].name).toBe('Order Product');
          expect(body.data.items[0].unitPrice).toBe(12.5);
        }
      } else {
        expect(body).toEqual(JSON.parse(String(row.expected_response_body)));
      }
    });
  }
});
