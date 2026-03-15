export interface Email {
  id: string;
  threadId: string;
  from: string;
  fromName: string;
  to: string;
  subject: string;
  body: string;
  date: string;
  isUnread: boolean;
  isStarred: boolean;
  labels: string[];
  snippet: string;
}

export interface Contact {
  email: string;
  name: string;
}

export interface StoredConfig {
  clientId: string;
  clientSecret: string;
  email?: string;
}

export interface StoredTokens {
  accessToken: string;
  refreshToken: string;
  expiry: number;
}
