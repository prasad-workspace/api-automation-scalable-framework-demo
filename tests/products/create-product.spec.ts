import { randomInt, randomUUID } from 'node:crypto';
import { expect, test } from '../../src/fixtures/client.fixture';
import { expectJsonContentType, expectStatus, expectTimestamp } from '../../src/assertions/common.assertions';
import { testDataMapping } from '../../src/data/test-data-mapping';
import { loginAndGetAuthHeaders } from '../../src/utils/authentication-setup';
import { readExcelFile } from '../../src/utils/excel-reader';
import { parseTestTags } from '../../src/utils/test-tags';
import type { RequestHeaders } from '../../shared/mock-auth';

const { fileName, sheetName } = testDataMapping.products.create;
const testCases = await readExcelFile(fileName, sheetName);
const testCasesById = new Map(testCases.map((row) => [String(row.test_ids), row]));
const getTestCase = (testId: string | undefined) => {
  const row = testId ? testCasesById.get(testId) : undefined;
  if (!row) throw new Error(`No create-product test data found for test ID "${testId ?? 'missing'}".`);
  return row;
};

test.describe('Create Product API Test Suite', () => {
  let requestHeaders: RequestHeaders;
  let requestBody: string;
  let productName: string;
  let name2: string;
  let name100: string;
  let name101: string;
  let categoryId: string;

  test.beforeEach(async ({ client }, testInfo) => {
    const testId = testInfo.annotations.find((annotation) => annotation.type === 'test-id')?.description;
    const row = getTestCase(testId);
    const setupHeaders = await loginAndGetAuthHeaders(client);
    const rowHeaders = row.headers && typeof row.headers === 'object' && !Array.isArray(row.headers)
      ? row.headers as RequestHeaders
      : {};
    requestHeaders = String(row.setup ?? '').includes('login') ? { ...setupHeaders, ...rowHeaders } : { ...rowHeaders };

    const suffix = randomUUID().replaceAll('-', '').slice(0, 12);
    productName = `Product ${suffix}`;
    name2 = String.fromCharCode(0x4e00 + randomInt(0x9fff - 0x4e00), 0x4e00 + randomInt(0x9fff - 0x4e00));
    name100 = `${'P'.repeat(88)}${suffix}`;
    name101 = `${'P'.repeat(89)}${suffix}`;
    const category = await client.categoryClient.createCategory({ name: `Product Category ${suffix}` }, { headers: setupHeaders });
    expect(category.status()).toBe(201);
    categoryId = (await category.json()).data.id;

    requestBody = String(row.request_body)
      .replaceAll('<product_name>', productName)
      .replaceAll('<name_2>', name2)
      .replaceAll('<name_100>', name100)
      .replaceAll('<name_101>', name101)
      .replaceAll('<category_id>', categoryId)
      .replaceAll('<missing_category_id>', '00000000-0000-4000-8000-000000000001')
      .replaceAll('<description_1000>', 'D'.repeat(1000))
      .replaceAll('<description_1001>', 'D'.repeat(1001));
  });

  for (const row of testCases) {
    test(
      row.test_name,
      {
        tag: parseTestTags(row.test_tags),
        annotation: { type: 'test-id', description: String(row.test_ids) },
      },
      async ({ client }) => {
        const requestData = requestBody === 'null' ? requestBody : JSON.parse(requestBody);
        const headers = requestBody === 'null'
          ? { ...requestHeaders, 'Content-Type': 'application/json' }
          : requestHeaders;
        const response = await client.productClient.createProduct(requestData, { headers });
        expectStatus(response, row.expected_status_code);
        expectJsonContentType(response);

        const body = await response.json();
        const expected = JSON.parse(String(row.expected_response_body)
          .replaceAll('<product_name>', productName)
          .replaceAll('<name_2>', name2)
          .replaceAll('<name_100>', name100)
          .replaceAll('<description_1000>', 'D'.repeat(1000))
          .replaceAll('<category_id>', categoryId));

        if (response.status() === 201) {
          expect(body).toEqual({
            data: {
              ...expected.data,
              id: expect.stringMatching(/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i),
              createdAt: expect.any(String),
              updatedAt: expect.any(String),
            },
          });
          expectTimestamp(body.data.createdAt);
          expectTimestamp(body.data.updatedAt);
        } else {
          expect(body).toEqual(expected);
        }
      },
    );
  }
});
