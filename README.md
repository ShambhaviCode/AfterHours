<p align="center">
  <img src="docs/img/logo.svg" width="96" alt="Lumi, the AfterHours mascot" />
</p>

<h1 align="center">AfterHours</h1>

<p align="center"><b>A little time for yourself.</b></p>

<p align="center">
  Tap the mic, say how today really went, and hear Lumi answer back, warmly and out loud.<br/>
  A voice-first wellbeing companion for long winter evenings, built end to end on AWS.
</p>

<p align="center">
  <a href="https://d7fglr22qxdx7.cloudfront.net"><b>Open the live app →</b></a> ·
  <a href="docs/DEMO.md">Demo script</a> ·
  <a href="docs/ARCHITECTURE.md">Architecture</a> ·
  <a href="docs/SUBMISSION.md">Winter Hacks write-up</a>
</p>

<p align="center">
  <img alt="Amazon Bedrock" src="https://img.shields.io/badge/Amazon_Bedrock-Nova_Lite-7B42BC?logo=amazonaws&logoColor=white" />
  <img alt="Amazon Transcribe" src="https://img.shields.io/badge/Amazon_Transcribe-streaming-2E6A45?logo=amazonaws&logoColor=white" />
  <img alt="Amazon Polly" src="https://img.shields.io/badge/Amazon_Polly-neural-E8743B?logo=amazonaws&logoColor=white" />
  <img alt="AWS CDK" src="https://img.shields.io/badge/AWS_CDK-one_stack-FF9900?logo=amazonaws&logoColor=white" />
</p>
<p align="center">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white" />
  <img alt="Tests" src="https://img.shields.io/badge/tests-27_passing-2E6A45" />
  <img alt="Live checks" src="https://img.shields.io/badge/live_AWS_checks-18_passing-2E6A45" />
  <img alt="License MIT" src="https://img.shields.io/badge/license-MIT-3B2340" />
</p>

<p align="center">
  <img src="docs/img/showcase.jpg" alt="AfterHours on a phone: Home, Talk with Lumi, Journal, a CBT lesson and Self-checks" />
</p>

> AfterHours is a gentle everyday companion. It is not therapy, a medical app or a diagnostic tool.

## The problem

Winter is when evenings get long. It's dark by six, plans get cancelled because of the cold, and the walk home is the only time you're alone with your thoughts. Seasonal low mood is common, and most people never talk to anyone about the small heavy stuff: a hard meeting, a quiet weekend, a worry that won't settle.

The apps that could help start with a blank text box and a wall of exercises. Typing out your feelings at 11 pm is a chore, and most people simply don't. Talking is easier. It's how we decompress with a friend.

## What AfterHours does

Talk it out the way you would with a friend. Lumi listens, answers out loud, and helps you keep what matters.

| | |
| --- | --- |
| 🎙️ **Voice in, voice out** | Tap and talk. Amazon Transcribe turns your words into text, Amazon Bedrock writes Lumi's reply, and Amazon Polly speaks it aloud in a natural neural voice. You can also type. The waveform and Lumi's mouth move with the real audio levels. |
| 🌍 **9 languages** | English (India, US, UK), Hindi, Spanish, French, German, Portuguese and Japanese, each with its own Polly voice. |
| 📓 **A private journal** | Save any conversation. Bedrock drafts a title, summary and mood, and nothing is saved until you approve it. Write or record reflections, search them, and see them on a calendar. |
| 💌 **Letter to Spring** | Write to your future self and seal it. The server refuses to reveal the letter until the date you chose, even through the API. |
| 💭 **Reframe a thought** | Type a thought that's weighing on you. Lumi uses a CBT thought record to suggest a kinder, more balanced way to see it. |
| 🧭 **Winter Quests** | Name a small goal ("go outside more") and Lumi turns it into five tiny, doable steps you can tick off. |
| 📚 **Skills lessons** | Five 3-minute CBT-based lessons: thought traps, self-compassion, procrastination, boundaries and winter light. |
| 🧩 **Self-checks** | Standard, validated questionnaires: PHQ-9 (mood), GAD-7 (worry), ASRS (attention), ACE (childhood experiences), NPI-16 and the Big Five. Results stay on your device unless you choose to save them. Mature checks are hidden for teens. |
| 🌬️ **Tiny resets** | Guided breathing, a gratitude moment, a daily reflection prompt, tiny habits and a spoken daily affirmation. |
| 📈 **Weekly insight** | Once a week, Bedrock looks back at your reflections and writes a short, kind summary of what helped. |
| 🔈 **Sound and read-aloud** | A soft winter soundscape that fades out whenever you speak or Lumi replies, gentle tap sounds, and "Read this screen to me" for anyone who would rather listen. |
| 📤 **Share** | Turn a reflection, gratitude or insight into a share card for WhatsApp, Telegram, X or email. |

## Screens

<table>
  <tr>
    <td align="center"><img src="docs/img/welcome.jpg" width="230" alt="Welcome" /><br/><sub><b>Welcome:</b> meet Lumi</sub></td>
    <td align="center"><img src="docs/img/home.jpg" width="230" alt="Home" /><br/><sub><b>Home:</b> today's little moments</sub></td>
    <td align="center"><img src="docs/img/talk.jpg" width="230" alt="Talk with Lumi" /><br/><sub><b>Talk:</b> tap, speak, hear Lumi</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/img/journal.jpg" width="230" alt="Journal" /><br/><sub><b>Journal:</b> search, filter, sealed letters</sub></td>
    <td align="center"><img src="docs/img/grow.jpg" width="230" alt="Grow" /><br/><sub><b>Grow:</b> every reset in one place</sub></td>
    <td align="center"><img src="docs/img/breathe.jpg" width="230" alt="Breathing" /><br/><sub><b>Breathe:</b> one calm minute</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/img/skill.jpg" width="230" alt="CBT lesson" /><br/><sub><b>Skills:</b> 3-minute CBT lessons</sub></td>
    <td align="center"><img src="docs/img/checks.jpg" width="230" alt="Self-checks" /><br/><sub><b>Self-checks:</b> validated, private</sub></td>
    <td align="center"><img src="docs/img/letter.jpg" width="230" alt="Letter to Spring" /><br/><sub><b>Letter to Spring:</b> sealed until spring</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/img/quests.jpg" width="230" alt="Winter Quests" /><br/><sub><b>Quests:</b> goals made tiny</sub></td>
    <td align="center"><img src="docs/img/me.jpg" width="230" alt="Me" /><br/><sub><b>Me:</b> reflections calendar</sub></td>
    <td align="center"><img src="docs/img/hero.jpg" width="230" alt="Desktop" /><br/><sub><b>Laptop:</b> the same app, framed</sub></td>
  </tr>
</table>

Designed phone-first and tested at every width from a 320px phone to a 1920px desktop, in portrait and landscape, with no overflow and tap targets of at least 44px.

## Try it in 60 seconds (for judges)

1. Open **[d7fglr22qxdx7.cloudfront.net](https://d7fglr22qxdx7.cloudfront.net)** on your phone or laptop and create an account.
2. Tap the big green mic, say how your day went, and tap again. Watch Transcribe's text appear, then hear Lumi reply through Polly.
3. Tap **Save to journal**. Bedrock drafts a summary; approve it and find it in the Journal.
4. Open **Grow → Letter to Spring**, seal a letter, and try to open it. It stays locked.
5. Open **Grow → Reframe** and type a worry to see a CBT-style reframe.
6. Tap the speaker in any header and choose **Read this screen to me**.

## How AWS is used

Every service does real work. Switch any of them off and a feature visibly stops.

| Service | What it does in AfterHours |
| --- | --- |
| **Amazon Bedrock** (Nova Lite, Converse API) | Lumi's replies, journal summaries, daily prompts, CBT reframes, quest plans and weekly insights |
| **Amazon Transcribe** (streaming) | Turns your recorded voice (16 kHz audio) into text |
| **Amazon Polly** (neural) | Speaks Lumi's replies, affirmations and read-aloud in 9 languages |
| **Amazon Cognito** | Sign-up and sign-in; every API call carries a verified JWT |
| **Amazon API Gateway** (HTTP API) | JWT authorizer, throttling and access logs in front of the API |
| **AWS Lambda** ×3 | Voice, data and account functions, each with its own least-privilege IAM role |
| **Amazon DynamoDB** | One table for profiles, conversations, journal, letters, quests and progress |
| **Amazon S3** | Private voice notes via presigned uploads, plus the website files |
| **Amazon CloudFront** | Serves the app over HTTPS with security headers and microphone permission policy |
| **CloudWatch and X-Ray** | Logs and traces for every function |
| **AWS CDK** | The whole stack, website included, deploys with one command |

**Verified live**, not just mocked: [`scripts/verify-live.py`](scripts/verify-live.py) runs 18 checks against the deployed stack, from real speech to Transcribe (about 3 s), Bedrock (about 2 s) and Polly through to journal storage, the sealed letter, quests, weekly insight and full data deletion. All 18 pass.

![Live verification run](docs/live-verification.png)

## Architecture

```mermaid
flowchart LR
  U([You]) --> CF[CloudFront<br/>React 19 app]
  CF --> COG[Cognito<br/>sign-in]
  CF -->|JWT| API[API Gateway<br/>HTTP API]
  API --> V[Voice Lambda]
  API --> D[Data Lambda]
  API --> A[Account Lambda]
  V --> TR[Transcribe<br/>streaming]
  V --> BR[Bedrock<br/>Nova Lite]
  V --> PO[Polly<br/>neural]
  D --> DDB[(DynamoDB)]
  D --> S3[(S3<br/>private audio)]
  A --> DDB
  A --> COG
```

- **Private by design.** No AWS keys ever reach the browser. Audio is recorded only while the mic is on, and you can delete everything, including your account, from Settings.
- **Safe by design.** Crisis language anywhere (chat, reframes, quests, self-checks) brings up real helplines: Tele-MANAS 14416, 988, Samaritans 116 123 and findahelpline.com. Teen mode turns on for ages 13–17.
- **Honest by design.** Lumi never diagnoses. Self-check results are framed as a starting point to talk to someone, not a label. AI summaries are drafts until you approve them.
- **Accessible.** Read-aloud, captions, larger text, higher contrast, calmer motion and reduced-motion support, keyboard focus states and safe-area padding for phones with notches.

## Run it locally

```bash
git clone https://github.com/ShambhaviCode/AfterHours.git
cd AfterHours
npm install
npm run dev          # http://localhost:5173
```

With no backend configured, the app runs in **demo mode** with a clear banner on every screen. The mic and waveform are real, but replies are labelled sample text and data stays in your browser.

### Deploy your own

Open AWS CloudShell in a region with Bedrock, Transcribe and Polly, and paste:

```bash
git clone --depth 1 https://github.com/ShambhaviCode/AfterHours /tmp/ah-src && bash /tmp/ah-src/scripts/cloudshell-deploy.sh
```

It checks your account, picks a Bedrock model your region allows, runs the tests, bootstraps CDK if needed, deploys, and prints your live URL. Or, with AWS credentials locally: `npm run deploy`.

| CDK context | Default | Turns on |
| --- | --- | --- |
| `bedrockModelId` | `us.amazon.nova-lite-v1:0` | Any Bedrock Converse model or inference profile |
| `retainData` | `false` | Keep the table and audio bucket if the stack is deleted |
| `localOrigins` | `http://localhost:5173` | Extra CORS and sign-in origins for local development |
| `googleClientId`, `googleClientSecretName` | unset | "Continue with Google" through Cognito |

## Quality

```bash
npm test                              # 23 API tests + 4 audio tests (Vitest)
npm run typecheck                     # strict TypeScript across app, backend and infra
npm run build                         # production build
python3 scripts/verify-live.py        # 18 end-to-end checks against a live deployment
python3 scripts/responsive-audit.py   # 31 screens × 18 screen sizes
```

## Documentation

[Architecture](docs/ARCHITECTURE.md) · [Demo script](docs/DEMO.md) · [Winter Hacks write-up](docs/SUBMISSION.md) · [Store listing](docs/STORE_LISTING.md)

<p align="center">
  Built with care by <a href="https://github.com/ShambhaviCode">Shambhavi</a> for Winter Hacks 2026 · MIT License
</p>
