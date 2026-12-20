# AfterHours architecture

```
Browser (React SPA on CloudFront + private S3)
  │  Cognito sign-up / sign-in (SRP, optional Google via Hosted UI)
  │  Mic → AudioWorklet → 16 kHz PCM16 (only while recording)
  │  Authorization: Bearer <Cognito ID token>
  ▼
API Gateway HTTP API  ── JWT authorizer (Cognito) ── throttling 20 rps / burst 50 ── access logs
  ├── Voice Lambda    POST /transcribe  → Amazon Transcribe streaming (PCM chunks, nothing stored)
  │                   POST /chat        → safety screen → Amazon Bedrock Converse → Amazon Polly (MP3)
  │                   POST /speak, POST /reflections/summarize, GET /prompt/daily
  ├── Data Lambda     profile, conversations, journal CRUD, activities, progress,
  │                   presigned POST/GET for user-approved recordings
  └── Account Lambda  DELETE /data, DELETE /account (DynamoDB purge, S3 purge, Cognito AdminDeleteUser)
        │
        ├── DynamoDB (single table, pk = USER#<sub>, PITR, AWS-managed encryption)
        ├── S3 audio bucket (private, SSE, TLS-only, users/<sub>/ prefix, only when the user opts in)
        └── CloudWatch Logs (structured; never logs transcripts, journal text or audio) + X-Ray
```

## Core voice loop

1. **Listening.** `Recorder` opens the mic on tap. An `AnalyserNode` feeds the live waveform, the mic ring and Lumi's antennae, all from real input levels. An `AudioWorklet` collects frames. Recording stops on tap, or automatically at 90 s.
2. **Processing.** Frames are resampled to 16 kHz PCM16 and base64-encoded, then sent to `POST /transcribe`. The Lambda streams 8 KB chunks into `StartStreamTranscription` and joins the final (non-partial) results.
3. **Thinking.** `POST /chat` stores the user turn, loads the last 16 messages, and runs a keyword safety screen. It builds a system prompt from the profile (name, language, style, interests, age band, voice/text mode) and calls Bedrock `Converse`.
4. **Speaking.** The reply is synthesised by Polly (neural voice per language, SSML prosody for the speed setting) and returned as MP3. `Player` plays it through an analyser, so Lumi's mouth moves with the real output level. Tapping the mic interrupts playback.
5. **Saving.** "Save as reflection" calls `/reflections/summarize`. The user edits the title, summary and mood, then approves before `POST /journal` writes anything.

## Data model (DynamoDB, one table)

| sk | Item |
| --- | --- |
| `PROFILE` | preferences, accessibility, voice, onboarding progress, `teenMode` |
| `CONV#<id>` | conversation metadata |
| `MSG#<convId>#<msgId>` | one chat turn |
| `JOURNAL#<id>` | reflection (title, body, summary, mood, kind, optional `audioKey`) |
| `ACT#<id>` | activity (conversation, breathing, gratitude, reflection, habit) |
| `CHECKIN#<date>` | daily check-in (idempotent) |
| `PROMPT#daily` | cached AI daily prompt |

IDs are time-sortable (`base36 millis + random`), so prefix queries come back in chronological order.

## Security & privacy

- Every route needs a Cognito JWT. The user id comes only from the verified `sub` claim, never from the request body.
- Path ids are validated (`^[a-z0-9]{1,40}$`), and bodies are validated with strict Zod schemas (unknown fields rejected, size limits).
- Least-privilege IAM: only the voice function can call Bedrock, Transcribe or Polly. Only the data function can presign S3. Only the account function can delete Cognito users or list the bucket. Bedrock access is scoped to the configured model and inference profile.
- Audio: nothing is stored by default. Recordings are kept only when an adult user switches on "Keep the voice recording" for a journal entry. Uploads use a 5-minute presigned POST locked to `users/<sub>/audio/*.wav`, `audio/wav` and 6 MB. Server code rejects any `audioKey` outside the caller's prefix.
- Web: CloudFront with an S3 origin access control, HSTS, `X-Frame-Options: DENY`, and `Permissions-Policy: microphone=(self)`.
- Age: 13+ at sign-up. 13–17 need a guardian acknowledgement and get teen mode (stricter prompt, no audio retention). An unknown age defaults to teen-level safeguards. Under-13s are stopped kindly.
- Safety: the crisis screen returns helplines (Tele-MANAS 14416, 988, Samaritans 116 123, findahelpline.com), and the model is told to encourage real-world help. Lumi never diagnoses, never talks about medication, and discourages dependency.

## Why these AWS services

| Service | Used for |
| --- | --- |
| Cognito | Accounts, email verification, password reset, optional Google, JWTs for the API |
| API Gateway (HTTP) | JWT auth, CORS, throttling, access logs |
| Lambda | Three functions with separate IAM roles, one bundle |
| Bedrock | Companion replies, reflection summaries, daily prompts |
| Transcribe (streaming) | Speech → text in 9 languages, no storage |
| Polly (neural) | Spoken replies and voice preview |
| DynamoDB | All user data |
| S3 | Opt-in recordings, plus the static site |
| CloudFront | HTTPS hosting with security headers |
| CloudWatch | Logs, retention, X-Ray traces |

## Supported languages

English (US, UK, India), Hindi, Spanish (US), French, German, Portuguese (Brazil), Japanese. Each is supported by Transcribe streaming, the model, and a Polly neural voice.
