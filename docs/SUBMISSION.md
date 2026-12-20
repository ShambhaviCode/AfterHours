# AfterHours · Winter Hacks 2026 submission

**Tagline:** A little time for yourself.
**GitHub:** https://github.com/ShambhaviCode/AfterHours (branch `feature/afterhours-app`, PR #1)
**Live app:** _add the `WebUrl` printed by `scripts/cloudshell-deploy.sh`_

## One-line pitch

AfterHours is a voice-first companion for the hardest hour of a winter day: the long, dark evening when routines slip and people go quiet. Tap the mic, say what's on your mind, and Lumi listens, answers out loud, and helps you keep a small daily habit of reflection.

## The problem (winter, honestly framed)

Winter changes how people live. Daylight is short, evenings are long and indoors, plans thin out after the holidays, and the routines that keep people steady (walks, meet-ups, a regular bedtime) are the first to slip. Many people don't need therapy; they need a low-effort way to check in with themselves and keep small, healthy habits going until spring.

Typing a journal entry at 10 pm when you're tired is a real barrier. Speaking is easier.

## The solution

- **Talk, don't type.** One tap records your voice. **Amazon Transcribe** turns it into text, **Amazon Bedrock** writes a warm, non-clinical reply with one gentle follow-up question, and **Amazon Polly** speaks it back. Lumi, our original mascot, reacts to the real audio levels.
- **Keep what matters.** Turn any conversation into a private journal reflection. Bedrock drafts the summary; you edit and approve it before anything is saved.
- **Tiny resets for long evenings.** Guided breathing, three good things, one reflection question, and tiny habits ("step outside for five minutes", "message someone you care about"). Progress celebrates showing up, never streaks or scores.
- **See your season.** A reflections calendar and mood distribution show how your weeks have felt.
- **Useful all year.** Winter is where the need is sharpest, but nothing is seasonal-only.

## Safety & responsibility

- Lumi never diagnoses, never discusses medication, and says clearly it is an AI, not a therapist.
- Crisis language triggers on-screen helplines (Tele-MANAS 14416, 988, Samaritans 116 123, findahelpline.com) and a care-first reply.
- 13+ only; 13–17 need a guardian acknowledgement and get stricter safeguards; unknown age defaults to the safer mode.
- The mic records only while the button is red. Audio is not stored unless an adult opts in per entry.
- One-tap deletion of all data or the whole account.

## AWS architecture (what is actually used)

| Service | Role in AfterHours |
| --- | --- |
| Amazon Cognito | Sign-up, email verification, password reset, JWTs |
| Amazon API Gateway (HTTP) | JWT-authorised API, CORS, throttling, access logs |
| AWS Lambda | 3 functions (voice, data, account), each with its own least-privilege role |
| Amazon Transcribe (streaming) | Speech → text, 9 languages, nothing stored |
| Amazon Bedrock (Nova Lite) | Companion replies, reflection summaries, daily prompts |
| Amazon Polly (neural) | Spoken replies |
| Amazon DynamoDB | Profiles, conversations, journal, activity progress |
| Amazon S3 | Opt-in private recordings; static site hosting |
| Amazon CloudFront | HTTPS delivery with security headers |
| Amazon CloudWatch | Structured logs (no personal content logged), X-Ray traces |

Everything is defined in one AWS CDK stack (`infra/`) and deploys with one command from AWS CloudShell.

## Team leader contribution

_Edit to reflect your team accurately._ Shambhavi led the project: defined the product concept, brand (AfterHours, Lumi), target experience and design references, set the safety and age-appropriateness requirements, and directed the build, testing and AWS deployment. The implementation was produced with AI-assisted development (Claude) under her direction and review.

## Verification status

- ✅ 22 automated tests (18 backend API against mocked AWS SDK calls, 4 audio encoding), TypeScript typecheck, production build, `cdk synth`.
- ✅ Full browser walkthrough of the UI journey in local demo mode, with no console errors.
- ⏳ Live AWS deployment and the real Transcribe → Bedrock → Polly loop: _mark ✅ only after testing the deployed URL._

## 3-minute demo (winter framing)

| Time | Show | Say |
| --- | --- | --- |
| 0:00–0:20 | Welcome screen, Lumi waving | "Winter evenings are long, dark, and easy to spend alone with your thoughts. AfterHours gives you a little time for yourself." |
| 0:20–0:45 | Sign up and get the email code (Cognito) | "Real accounts, private by default." |
| 0:45–1:30 | First conversation: tap the mic and say *"It's dark by five and I've stopped going out after work."* Waveform moves; Lumi thinks, then speaks | "That's Amazon Transcribe, then Bedrock, then Polly, live." |
| 1:30–1:55 | Personalise: name, language, Lumi's style; the "Your space is ready" screen | "Everything is optional and editable." |
| 1:55–2:30 | Talk again, then 📓 Save: edit the Bedrock summary, then Save to journal | "Nothing is saved until you approve it." |
| 2:30–2:50 | Journal entry, then the calendar and mood distribution on Me; Breathe for a few seconds | "Small resets, no streak pressure." |
| 2:50–3:00 | Architecture table | "Ten AWS services, one CDK stack, deletable in one tap." |

**Backup:** if the venue mic is noisy, use "I'd rather write": the same Bedrock path runs from text.
