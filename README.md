# AfterHours
A little time for yourself.

**Live:** https://d7fglr22qxdx7.cloudfront.net · **Winter Hacks write-up:** [docs/SUBMISSION.md](docs/SUBMISSION.md)

![AfterHours screens](docs/screens.jpg)

AfterHours is a voice-first wellbeing companion. You tap the mic and talk to **Lumi**, an original AI companion. Your speech is transcribed by **Amazon Transcribe**, Lumi replies through **Amazon Bedrock**, and the reply is spoken aloud by **Amazon Polly**. You can save the moment as a private journal reflection, and gentle activities (breathing, gratitude, self-reflection, tiny habits) track progress without streak pressure.

> AfterHours is not a therapy replacement, medical application or diagnostic tool.

## What's in the repo

| Folder | What it is |
| --- | --- |
| `app/` | React 19 + TypeScript + Vite single-page app (Fredoka / Nunito Sans, Framer Motion, Amplify Auth) |
| `backend/` | Lambda API in TypeScript (Bedrock, Transcribe streaming, Polly, DynamoDB, S3, Cognito admin), Vitest tests |
| `infra/` | AWS CDK stack that deploys everything, including the website |
| `docs/` | Architecture, environment, and the 3-minute demo script |

## Quick start: preview the UI (no AWS needed)

```bash
npm install
npm run dev            # http://localhost:5173
```

Without a backend configured, the app runs in **demo mode**. A striped banner says so on every screen. Mic capture and the waveform are real, but transcription and Lumi's replies are labelled sample text and data stays in the browser. Demo mode is only for previewing the interface.

## Deploy to AWS from CloudShell (fastest)

Open AWS CloudShell in **us-east-1** and paste:

```bash
git clone --depth 1 -b feature/afterhours-app https://github.com/ShambhaviCode/AfterHours /tmp/ah-src && bash /tmp/ah-src/scripts/cloudshell-deploy.sh
```

It checks your account and region, bootstraps CDK if needed, builds, deploys, and prints the live URL. No Docker or local setup needed.

## Deploy to AWS (one command)

Prerequisites: Node 20+, AWS CLI credentials, CDK bootstrapped once (`npx cdk bootstrap` from `infra/`).

1. **Bedrock model.** The default is Amazon Nova Lite (`us.amazon.nova-lite-v1:0`), a first-party Bedrock model that needs no use-case form. To use Claude instead, deploy with `-c bedrockModelId=us.anthropic.claude-haiku-4-5-20251001-v1:0` (first-time Anthropic use requires the use-case form, and third-party models may be billed differently against promotional credits).
2. Deploy:

   ```bash
   npm run deploy         # builds backend + app, then cdk deploy
   ```

   CDK prints `WebUrl`. Open it. That's the live app, already configured (CDK writes `/config.json` next to the site).
3. Optional, local dev against your AWS backend:

   ```bash
   npm run config:local   # writes app/public/config.json from cdk-outputs.json
   npm run dev
   ```

Clean up with `npm run destroy -w infra`. By default data is deleted with the stack. Deploy with `-c retainData=true` to keep the table and bucket.

### Google sign-in (optional)

Create a Google OAuth client and store its secret in Secrets Manager. Then deploy with:

```bash
cd infra && npx cdk deploy -c googleClientId=XXX.apps.googleusercontent.com -c googleClientSecretName=afterhours/google
```

Add `https://<OAuthDomain>/oauth2/idpresponse` as an authorised redirect URI in Google. The "Continue with Google" button appears only when this is configured.

## Configuration

| Name | Where | Default | Purpose |
| --- | --- | --- | --- |
| `bedrockModelId` | CDK context | `us.amazon.nova-lite-v1:0` | Model for replies, summaries and daily prompts. Any Converse model or inference profile, e.g. `us.amazon.nova-pro-v1:0` or `us.anthropic.claude-haiku-4-5-20251001-v1:0`. Use an `eu.`/`apac.` profile outside the US. |
| `localOrigins` | CDK context | `["http://localhost:5173"]` | Extra CORS + OAuth callback origins |
| `retainData` | CDK context | `false` | Keep DynamoDB + audio bucket on stack deletion |
| `googleClientId`, `googleClientSecretName` | CDK context | unset | Enables Google federation |
| `CDK_DEFAULT_REGION` | env | `us-east-1` | Deployment region (needs Bedrock, Transcribe streaming, Polly neural) |
| `TABLE_NAME`, `AUDIO_BUCKET`, `USER_POOL_ID`, `BEDROCK_MODEL_ID` | Lambda env | set by CDK | Backend wiring; never in frontend code |
| `VITE_*` | `app/.env` | unset | Optional override of `/config.json` (see `app/.env.example`) |

No AWS credentials ever reach the browser. The app only holds the Cognito ID token for the signed-in user.

## Scripts

Verify a live deployment end to end (run in CloudShell): `python3 scripts/verify-live.py`

```bash
npm test          # backend API tests (Vitest + aws-sdk-client-mock) and audio-encoding tests
npm run typecheck # all three workspaces
npm run synth     # cdk synth (requires a built backend + app)
```

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`docs/DEMO.md`](docs/DEMO.md) and the Winter Hacks write-up in [`docs/SUBMISSION.md`](docs/SUBMISSION.md).

## License

MIT
