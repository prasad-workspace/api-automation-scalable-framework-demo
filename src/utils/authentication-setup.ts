import { ClientManager } from '../clients/client-manager';
import { mockAuth } from '../../shared/mock-auth';

export async function loginAndSetAuthHeader(client: ClientManager) {
  const response = await client.authClient.login({ email: mockAuth.email, password: mockAuth.password });
  if (!response.ok()) {
    throw new Error(`Login setup failed with HTTP ${response.status()}.`);
  }

  const body = await response.json();
  client.setHeaders({
    ...client.getHeaders(),
    Authorization: `${body.data.tokenType} ${body.data.accessToken}`,
  });
}
