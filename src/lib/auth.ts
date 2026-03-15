import { google } from 'googleapis';
import { createServer } from 'http';
import { URL } from 'url';
import open from 'open';
import { getConfig, getTokens, saveTokens } from './config.js';

const REDIRECT_PORT = 9876;
const REDIRECT_URI = `http://localhost:${REDIRECT_PORT}/callback`;
const SCOPES = ['https://www.googleapis.com/auth/gmail.modify'];

export function createOAuth2Client(clientId: string, clientSecret: string) {
  return new google.auth.OAuth2(clientId, clientSecret, REDIRECT_URI);
}

export async function getAuthenticatedClient() {
  const config = getConfig();
  const tokens = getTokens();

  if (!config || !tokens) {
    throw new Error('Not authenticated. Run `gmail setup` first.');
  }

  const client = createOAuth2Client(config.clientId, config.clientSecret);
  client.setCredentials({
    access_token: tokens.accessToken,
    refresh_token: tokens.refreshToken,
    expiry_date: tokens.expiry,
  });

  // Auto-refresh if expired
  if (tokens.expiry && Date.now() >= tokens.expiry - 60000) {
    const { credentials } = await client.refreshAccessToken();
    saveTokens({
      accessToken: credentials.access_token || tokens.accessToken,
      refreshToken: credentials.refresh_token || tokens.refreshToken,
      expiry: credentials.expiry_date || 0,
    });
    client.setCredentials(credentials);
  }

  return client;
}

export function startOAuthFlow(clientId: string, clientSecret: string): Promise<{
  accessToken: string;
  refreshToken: string;
  expiry: number;
  email: string;
}> {
  return new Promise((resolve, reject) => {
    const client = createOAuth2Client(clientId, clientSecret);

    const authUrl = client.generateAuthUrl({
      access_type: 'offline',
      scope: SCOPES,
      prompt: 'consent',
    });

    const server = createServer(async (req, res) => {
      try {
        const url = new URL(req.url || '', `http://localhost:${REDIRECT_PORT}`);

        if (url.pathname === '/callback') {
          const code = url.searchParams.get('code');
          if (!code) {
            res.writeHead(400);
            res.end('Missing code');
            return;
          }

          const { tokens } = await client.getToken(code);
          client.setCredentials(tokens);

          // Get user email
          const gmail = google.gmail({ version: 'v1', auth: client });
          const profile = await gmail.users.getProfile({ userId: 'me' });
          const email = profile.data.emailAddress || 'unknown';

          res.writeHead(200, { 'Content-Type': 'text/html' });
          res.end('<html><body><h2>Done! You can close this tab.</h2><script>window.close()</script></body></html>');

          server.close();

          resolve({
            accessToken: tokens.access_token || '',
            refreshToken: tokens.refresh_token || '',
            expiry: tokens.expiry_date || 0,
            email,
          });
        }
      } catch (err) {
        res.writeHead(500);
        res.end('Auth failed');
        server.close();
        reject(err);
      }
    });

    server.listen(REDIRECT_PORT, () => {
      open(authUrl);
    });

    server.on('error', reject);
  });
}
