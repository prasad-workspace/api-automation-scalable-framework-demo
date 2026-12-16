import { test as base, expect } from '@playwright/test';
import { ClientManager } from '../clients/client-manager';

type ApiFixtures = {
  client: ClientManager;
};

export const test = base.extend<ApiFixtures>({
  client: async ({ request }, use) => {
    await use(new ClientManager(request));
  },
});

export { expect };
