import { test as base, expect } from '@playwright/test';
import { ClientManager } from '../clients/client-manager';

type ApiFixtures = {
  client: ClientManager;
};

export const test = base.extend<ApiFixtures>({
  client: async ({ request }, use, testInfo) => {
    const baseURL = String(testInfo.project.use.baseURL ?? process.env.BASE_URL ?? 'http://127.0.0.1:3000');
    await use(new ClientManager(request, testInfo, baseURL));
  },
});

export { expect };
