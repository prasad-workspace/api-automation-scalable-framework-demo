import { ClientManager } from '../clients/client-manager';
import { mockAuth, type RequestHeaders } from '../../shared/mock-auth';

export async function loginAndGetAuthHeaders(client: ClientManager): Promise<RequestHeaders> {
  const response = await client.authClient.login({ email: mockAuth.email, password: mockAuth.password });
  if (!response.ok()) {
    throw new Error(`Login setup failed with HTTP ${response.status()}.`);
  }

  const body = await response.json();
  return {
    Authorization: `${body.data.tokenType} ${body.data.accessToken}`,
  };
}
