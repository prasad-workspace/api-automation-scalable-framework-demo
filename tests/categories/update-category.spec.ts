import { randomUUID } from 'node:crypto';
import { expect, test } from '../../src/fixtures/client.fixture';
import { expectJsonContentType, expectStatus, expectTimestamp } from '../../src/assertions/common.assertions';
import { testDataMapping } from '../../src/data/test-data-mapping';
import { loginAndGetAuthHeaders } from '../../src/utils/authentication-setup';
import { readExcelFile } from '../../src/utils/excel-reader';
import { parseTestTags } from '../../src/utils/test-tags';
import type { RequestHeaders } from '../../shared/mock-auth';

const { fileName, sheetName } = testDataMapping.categories.update;
const testCases = await readExcelFile(fileName, sheetName);
const testCasesById = new Map(testCases.map((row) => [String(row.test_ids), row]));
const getTestCase = (testId: string | undefined) => {
  const row = testId ? testCasesById.get(testId) : undefined;
  if (!row) throw new Error(`No update-category test data found for test ID "${testId ?? 'missing'}".`);
  return row;
};

test.describe('Update Category API Test Suite', () => {
  let requestHeaders: RequestHeaders;
  let categoryId: string;
  let category: any;
  let categoryName: string;
  let duplicateName: string;
  let requestBody: string;

  test.beforeEach(async ({ client }, testInfo) => {
    const testId = testInfo.annotations.find((annotation) => annotation.type === 'test-id')?.description;
    const row = getTestCase(testId);
    const setupHeaders = await loginAndGetAuthHeaders(client);
    const rowHeaders = row.headers && typeof row.headers === 'object' && !Array.isArray(row.headers)
      ? row.headers as RequestHeaders
      : {};
    requestHeaders = String(row.setup ?? '').includes('login') ? { ...setupHeaders, ...rowHeaders } : { ...rowHeaders };
    const suffix = randomUUID().replaceAll('-', '').slice(0, 12);
    categoryName = `Original ${suffix}`;
    duplicateName = `Duplicate ${suffix}`;
    category = undefined;
    categoryId = String(row.category_id);

    if (String(row.setup ?? '').includes('create-category')) {
      const created = await client.categoryClient.createCategory(
        { name: categoryName, description: 'Original description' },
        { headers: setupHeaders },
      );
      expect(created.status()).toBe(201);
      category = (await created.json()).data;
      categoryId = category.id;
    } else if (categoryId === '<missing>') {
      categoryId = '00000000-0000-4000-8000-000000000001';
    }

    if (String(row.setup ?? '').includes('duplicate-category')) {
      const duplicate = await client.categoryClient.createCategory({ name: duplicateName }, { headers: setupHeaders });
      expect(duplicate.status()).toBe(201);
    }

    requestBody = String(row.request_body)
      .replaceAll('<unique_name>', `Updated ${suffix}`)
      .replaceAll('<category_name>', categoryName)
      .replaceAll('<duplicate_name>', duplicateName)
      .replaceAll('<duplicate_name_lower>', duplicateName.toLowerCase())
      .replaceAll('<name_1>', 'A')
      .replaceAll('<name_61>', `${'C'.repeat(49)}${suffix}`)
      .replaceAll('<description_301>', 'D'.repeat(301));
  });

  for (const row of testCases) {
    test(
      row.test_name,
      {
        tag: parseTestTags(row.test_tags),
        annotation: { type: 'test-id', description: String(row.test_ids) },
      },
      async ({ client }) => {
        const response = await client.categoryClient.updateCategory(categoryId, JSON.parse(requestBody), { headers: requestHeaders });
        expectStatus(response, row.expected_status_code);
        expectJsonContentType(response);

        const body = await response.json();
        const expectedText = String(row.expected_response_body)
          .replaceAll('<unique_name>', `Updated ${categoryName.slice('Original '.length)}`)
          .replaceAll('<category_name>', categoryName)
          .replaceAll('<description_300>', 'D'.repeat(300));
        const expected = JSON.parse(expectedText);
        if (response.status() === 200) {
          expect(body).toEqual({ data: { ...expected.data, id: category.id, createdAt: category.createdAt, updatedAt: expect.any(String) } });
          expectTimestamp(body.data.createdAt);
          expectTimestamp(body.data.updatedAt);
        } else {
          expect(body).toEqual(expected);
        }
      },
    );
  }
});
