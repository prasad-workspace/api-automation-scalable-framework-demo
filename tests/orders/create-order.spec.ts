import { randomUUID } from 'node:crypto';
import { expect, test } from '../../src/fixtures/client.fixture';
import { expectJsonContentType, expectStatus, expectTimestamp } from '../../src/assertions/common.assertions';
import { testDataMapping } from '../../src/data/test-data-mapping';
import { loginAndGetAuthHeaders } from '../../src/utils/authentication-setup';
import { readExcelFile } from '../../src/utils/excel-reader';
import { parseTestTags } from '../../src/utils/test-tags';
import type { RequestHeaders } from '../../shared/mock-auth';

const { fileName, sheetName } = testDataMapping.orders.create;
const testCases = await readExcelFile(fileName, sheetName);
const byId = new Map(testCases.map(row => [String(row.test_ids), row]));
const getRow = (id?: string) => { const row = id ? byId.get(id) : undefined; if (!row) throw new Error(`Missing create-order data for test ID "${id ?? 'missing'}".`); return row; };
const missingId = '00000000-0000-4000-8000-000000000001';

test.describe('Create Order API Test Suite', () => {
  let headers: RequestHeaders;
  let requestBody: string;
  let cartId = missingId;
  let userId = missingId;
  let productId = missingId;
  let secondProductId = missingId;
  let productStock = 20;
  let cartQuantity = 2;

  test.beforeEach(async ({ client }, testInfo) => {
    const row = getRow(testInfo.annotations.find(a => a.type === 'test-id')?.description);
    const setup = String(row.setup ?? '');
    const setupHeaders = await loginAndGetAuthHeaders(client);
    const custom = row.headers && typeof row.headers === 'object' ? row.headers as RequestHeaders : {};
    headers = setup.includes('login') ? { ...setupHeaders, ...custom } : { ...custom };
    cartId = missingId; userId = missingId; productId = missingId; secondProductId = missingId;
    productStock = setup.includes('insufficient') ? 4 : 20;
    cartQuantity = setup.includes('insufficient') ? 2 : 2;
    const suffix = randomUUID().replaceAll('-', '').slice(0, 12);

    if (setup.includes('seed-cart') || setup.includes('seed-multi-cart') || setup.includes('insufficient')) {
      const user = await client.userClient.createUser({ name: `Order User ${suffix}`, email: `order-${suffix}@example.test` }, { headers: setupHeaders });
      expect(user.status()).toBe(201); userId = (await user.json()).data.id;
      const category = await client.categoryClient.createCategory({ name: `Order Category ${suffix}` }, { headers: setupHeaders });
      expect(category.status()).toBe(201); const categoryId = (await category.json()).data.id;
      const product = await client.productClient.createProduct({ name: 'Order Product', price: 12.5, stock: productStock, categoryId }, { headers: setupHeaders });
      expect(product.status()).toBe(201); productId = (await product.json()).data.id;
      if (setup.includes('seed-multi-cart') || setup.includes('atomic-insufficient')) {
        const second = await client.productClient.createProduct({ name: 'Second Order Product', price: 8.25, stock: 20, categoryId }, { headers: setupHeaders });
        expect(second.status()).toBe(201); secondProductId = (await second.json()).data.id;
        if (setup.includes('atomic-insufficient')) {
          const firstProduct = await client.productClient.patchProduct(productId, { stock: 5 }, { headers: setupHeaders });
          expect(firstProduct.status()).toBe(200);
          const secondProduct = await client.productClient.patchProduct(secondProductId, { stock: 3 }, { headers: setupHeaders });
          expect(secondProduct.status()).toBe(200);
        }
        const cart = await client.cartClient.createCart({ userId, items: [{ productId, quantity: 2 }, { productId: secondProductId, quantity: 3 }] }, { headers: setupHeaders });
        expect(cart.status()).toBe(201); cartId = (await cart.json()).data.id;
        if (setup.includes('atomic-insufficient')) {
          const reserve = await client.cartClient.createCart({ userId, items: [{ productId: secondProductId, quantity: 3 }] }, { headers: setupHeaders });
          expect(reserve.status()).toBe(201);
          const reserved = await client.orderClient.createOrder({ cartId: (await reserve.json()).data.id }, { headers: setupHeaders });
          expect(reserved.status()).toBe(201);
        }
      } else if (setup.includes('insufficient')) {
        const target = await client.cartClient.createCart({ userId, items: [{ productId, quantity: 2 }] }, { headers: setupHeaders });
        expect(target.status()).toBe(201); cartId = (await target.json()).data.id;
        const reserve = await client.cartClient.createCart({ userId, items: [{ productId, quantity: 3 }] }, { headers: setupHeaders });
        expect(reserve.status()).toBe(201);
        const reserved = await client.orderClient.createOrder({ cartId: (await reserve.json()).data.id }, { headers: setupHeaders });
        expect(reserved.status()).toBe(201);
      } else {
        const cart = await client.cartClient.createCart({ userId, items: [{ productId, quantity: cartQuantity }] }, { headers: setupHeaders });
        expect(cart.status()).toBe(201); cartId = (await cart.json()).data.id;
      }
    }
    requestBody = String(row.request_body).replaceAll('<cart_id>', cartId).replaceAll('<user_id>', userId).replaceAll('<product_id>', productId);
  });

  for (const row of testCases) {
    test(row.test_name, { tag: parseTestTags(row.test_tags), annotation: { type: 'test-id', description: String(row.test_ids) } }, async ({ client }) => {
      const response = await client.orderClient.createOrder(JSON.parse(requestBody), { headers });
      expectStatus(response, row.expected_status_code);
      expectJsonContentType(response);
      const body = await response.json();
      const expected = JSON.parse(String(row.expected_response_body).replaceAll('<user_id>', userId).replaceAll('<product_id>', productId).replaceAll('<second_product_id>', secondProductId));
      if (response.status() === 201) {
        expect(body).toEqual({ data: { ...expected.data, id: expect.any(String), createdAt: expect.any(String), updatedAt: expect.any(String) } });
        expectTimestamp(body.data.createdAt); expectTimestamp(body.data.updatedAt);
        const product = await client.productClient.getProduct(productId, { headers: await loginAndGetAuthHeaders(client) });
        expectStatus(product, 200);
        const stockChange = row.test_ids === 'API-ORDER-CREATE-002' ? 2 : cartQuantity;
        expect((await product.json()).data.stock).toBe(productStock - stockChange);
      } else {
        expect(body).toEqual(expected);
        if (row.test_ids === 'API-ORDER-CREATE-009') {
          const firstProduct = await client.productClient.getProduct(productId, { headers: await loginAndGetAuthHeaders(client) });
          const secondProduct = await client.productClient.getProduct(secondProductId, { headers: await loginAndGetAuthHeaders(client) });
          expectStatus(firstProduct, 200); expectStatus(secondProduct, 200);
          expect((await firstProduct.json()).data.stock).toBe(5);
          expect((await secondProduct.json()).data.stock).toBe(0);
        }
      }
    });
  }
});
