export interface AppConfig {
  /** 'aws' talks to the deployed backend. 'demo' is a clearly labelled local preview with no AWS calls. */
  mode: 'aws' | 'demo';
  region?: string;
  apiUrl?: string;
  userPoolId?: string;
  userPoolClientId?: string;
  oauthDomain?: string;
  googleEnabled?: boolean;
}

let config: AppConfig = { mode: 'demo' };

export async function loadConfig(): Promise<AppConfig> {
  const env = import.meta.env;
  if (env.VITE_API_URL && env.VITE_USER_POOL_ID && env.VITE_USER_POOL_CLIENT_ID) {
    config = {
      mode: 'aws',
      region: env.VITE_AWS_REGION,
      apiUrl: env.VITE_API_URL,
      userPoolId: env.VITE_USER_POOL_ID,
      userPoolClientId: env.VITE_USER_POOL_CLIENT_ID,
      oauthDomain: env.VITE_OAUTH_DOMAIN,
      googleEnabled: env.VITE_GOOGLE_ENABLED === 'true',
    };
    return config;
  }
  try {
    const res = await fetch('/config.json', { cache: 'no-store' });
    if (res.ok && res.headers.get('content-type')?.includes('json')) {
      const c = (await res.json()) as AppConfig;
      if (c.mode === 'aws' && c.apiUrl && c.userPoolId && c.userPoolClientId) config = c;
    }
  } catch {
    /* fall through to demo */
  }
  return config;
}

export const getConfig = () => config;
export const isDemo = () => config.mode === 'demo';
