// Writes app/public/config.json from `cdk deploy` outputs so `npm run dev` talks to your AWS backend.
import { readFileSync, writeFileSync } from 'node:fs';
const outputs = JSON.parse(readFileSync(new URL('../cdk-outputs.json', import.meta.url), 'utf8')).AfterHours;
if (!outputs) throw new Error('cdk-outputs.json has no AfterHours stack. Run `npm run deploy` first.');
const config = {
  mode: 'aws',
  region: outputs.Region,
  apiUrl: outputs.ApiUrl,
  userPoolId: outputs.UserPoolId,
  userPoolClientId: outputs.UserPoolClientId,
  oauthDomain: outputs.OAuthDomain,
  googleEnabled: outputs.GoogleEnabled === 'true',
};
writeFileSync(new URL('../app/public/config.json', import.meta.url), JSON.stringify(config, null, 2));
console.log('Wrote app/public/config.json →', config.apiUrl);
