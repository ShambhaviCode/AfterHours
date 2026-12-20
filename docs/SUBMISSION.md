# AfterHours · Winter Hacks 2026 submission

**Tagline:** A little time for yourself.
**GitHub:** https://github.com/ShambhaviCode/AfterHours (branch `feature/afterhours-app`, PR #1)
**Live app:** https://d7fglr22qxdx7.cloudfront.net (AWS ap-southeast-2, Sydney)

## One-line pitch

AfterHours is a voice-first companion for the hardest hour of a winter day: the long, dark evening when routines slip and people go quiet. Tap the mic, say what's on your mind, and Lumi listens, answers out loud, and helps you keep a small daily habit of reflection.

## Judging criteria at a glance

### 1. Who it's for, and why they'd use it this season
**For:** students and young professionals (13+, with extra safeguards for teens) whose winter evenings get long, dark and quiet. Typical users are people away from home for the holidays, people working late as the sun sets at 5 pm, and anyone whose walks, meet-ups and bedtime slip when it's cold.

**Why now:** winter is when routines and social contact thin out, and Letters to Spring turns the season itself into something to look forward to. AfterHours gives them a two-minute evening ritual. Tap the mic, say how the day went, and Lumi answers out loud with a kind follow-up. Then save it, take a breathing break, or note three good things.

**What it helps them do:** put a heavy day into words without typing, notice patterns on the reflections calendar, and keep small habits going until spring. Lumi's reactions and the confetti make it fun, and a reflection is easy to share by reading it aloud to someone.

### 2. Built on AWS
Deployed and live on AWS: **Lambda, API Gateway, S3, DynamoDB and Cognito** (all from the Winter Hacks list), plus Bedrock, Transcribe, Polly, CloudFront and CloudWatch. It's one AWS CDK stack, and the live test results are below.

### 3. Design and usability
- **One obvious action per screen:** a big green button on every onboarding step, and a raised mic in the middle of the bottom bar.
- **Lumi shows what's happening:** it listens, thinks and talks, and the waveform moves with your real voice.
- **Every question is skippable;** typing is always an option ("I'd rather write").
- **Nothing is saved without your OK:** AI summaries are editable before saving.
- **Accessible:** larger text, higher contrast, calmer motion, captions always on screen, labelled controls.
- **Fits every screen,** tested at 320, 375, 390, 768, 1366, 1440 and 1920 px wide plus a landscape phone. Phones get the full-screen app. Tablets and laptops get a device frame with a short intro beside it.

## The problem (winter, honestly framed)

Winter changes how people live. Daylight is short, evenings are long and indoors, plans thin out after the holidays, and the routines that keep people steady (walks, meet-ups, a regular bedtime) are the first to slip. Many people don't need therapy; they need a low-effort way to check in with themselves and keep small, healthy habits going until spring.

Typing a journal entry at 10 pm when you're tired is a real barrier. Speaking is easier.

## The solution

- **Talk, don't type.** One tap records your voice. **Amazon Transcribe** turns it into text, **Amazon Bedrock** writes a warm, non-clinical reply with one gentle follow-up question, and **Amazon Polly** speaks it back. Lumi, our original mascot, reacts to the real audio levels.
- **Keep what matters.** Turn any conversation into a private journal reflection. Bedrock drafts the summary; you edit and approve it before anything is saved.
- **Tiny resets for long evenings.** Guided breathing, three good things, one reflection question, and tiny habits ("step outside for five minutes", "message someone you care about"). Progress celebrates showing up, never streaks or scores.
- **See your season.** A reflections calendar and mood distribution show how your weeks have felt.
- **Your week, gently noticed.** One tap and Bedrock looks over the last 7 days of reflections, moods and activities. It spots one kind pattern and suggests one tiny step, with no diagnosis and no scores.
- **💌 Letters to Spring (our signature winter feature).** In the darkest weeks, speak or write a letter to the you who made it through winter. It is sealed **on the server** until the first day of spring (or a date you choose). Even the owner can't read or edit it early, and the journal shows a countdown until it opens.
- **📚 Skills.** Five 3-minute swipe lessons drawn from CBT and self-compassion practice: thought traps, self-compassion, getting unstuck, kind boundaries, and **light & rhythm in winter**. Each ends with a practice step you can save.
- **🧩 Self-checks with badges.** Validated questionnaires: PHQ-9 (mood), GAD-7 (worry), ASRS v1.1 (attention), ACE (childhood experiences), NPI-16 (narcissistic traits) and the Big Five (personality, instead of the trademarked MBTI). Results are scored on the device and stay there unless saved, and every result says it isn't a diagnosis. High scores, or any answer on PHQ-9's self-harm question other than "not at all", bring up helplines immediately. Adult-only checks are hidden for teen accounts.
- **💭 Reframe a thought.** A CBT self-help skill: Bedrock names the thinking pattern in plain words, offers a kinder, balanced view and a tiny step. Crisis language is routed to helplines instead.
- **🧭 Winter Quests.** Name a goal ("get more daylight") and Bedrock turns it into 4–5 gentle steps, saved to DynamoDB. Each completed step counts toward your progress.
- **☀️ Daily affirmation** on Home, which Lumi reads aloud with Polly.
- **🎶 Soundscape and read-aloud.** A soft generated music-box soundscape (no noise) pauses automatically while you talk, alongside soft button sounds. "Read this screen to me" reads any page aloud with Amazon Polly.
- **Shareable cards.** Turn a reflection, your three good things or your weekly insight into a pastel Lumi card sized for Instagram and WhatsApp. It opens the phone's share sheet, and only the title and summary go on the card.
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
| Amazon Bedrock (Amazon Nova Lite, APAC inference profile) | Companion replies, reflection summaries, daily prompts |
| Amazon Polly (neural) | Spoken replies |
| Amazon DynamoDB | Profiles, conversations, journal, activity progress |
| Amazon S3 | Opt-in private recordings; static site hosting |
| Amazon CloudFront | HTTPS delivery with security headers |
| Amazon CloudWatch | Structured logs (no personal content logged), X-Ray traces |

Everything is defined in one AWS CDK stack (`infra/`) and deploys with one command from AWS CloudShell. From the Winter Hacks list it uses **Lambda, API Gateway, S3, DynamoDB and Cognito**, plus Bedrock, Transcribe, Polly, CloudFront and CloudWatch.

![Live verification](live-verification.png)

## Team leader contribution

_Edit to reflect your team accurately._ Shambhavi led the project: defined the product concept, brand (AfterHours, Lumi), target experience and design references, set the safety and age-appropriateness requirements, and directed the build, testing and AWS deployment. The implementation was produced with AI-assisted development (Claude) under her direction and review.

## Verification status

- ✅ 22 automated tests (18 backend API against mocked AWS SDK calls, 4 audio encoding), TypeScript typecheck, production build, `cdk synth`.
- ✅ Full browser walkthrough of the UI journey in local demo mode, with no console errors.
- ✅ **Live on AWS (20 Dec 2026, ap-southeast-2):** `scripts/verify-live.py` ran against the deployed stack. It sends a real spoken sentence (generated by Polly) through the deployed Lambdas: Amazon Transcribe transcribed it exactly (about 4 s), Amazon Bedrock replied (about 1.8 s), Amazon Polly returned an MP3 reply, Bedrock drafted a summary, and the reflection was saved and read back from DynamoDB. Progress updated, data deletion removed all 6 items, and the API returned HTTP 401 without a Cognito token. All checks passed, including Letters to Spring staying sealed on the server, Bedrock thought reframing, Winter Quest planning and completion, and the weekly insight (18 checks): see `docs/live-verification.png`.
- ⏳ Not yet tested by a person on the live site: sign-up with a real email, and talking into a real microphone on a phone.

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
