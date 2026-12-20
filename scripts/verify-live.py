#!/usr/bin/env python3
"""
Live end-to-end check of a deployed AfterHours stack (run in AWS CloudShell).

It uses Amazon Polly to speak a real sentence as 16 kHz PCM, then sends that audio through
the deployed Lambda functions exactly as the app does:
Transcribe → Bedrock → Polly → reflection summary → journal in DynamoDB → data deletion.
It also checks the website, its runtime config and that the API rejects unauthenticated calls.
A throwaway user id is used and its data is deleted at the end.
"""
import base64, json, os, subprocess, sys, time, urllib.request, urllib.error

STACK = os.environ.get("STACK", "AfterHours")
SUB = f"live-check-{int(time.time())}"
ok = True


def aws(*args):
    return subprocess.run(["aws", *args], check=True, capture_output=True, text=True).stdout


def out(key):
    return aws("cloudformation", "describe-stacks", "--stack-name", STACK, "--query",
               f"Stacks[0].Outputs[?OutputKey=='{key}'].OutputValue", "--output", "text").strip()


def fn(prefix):
    return aws("cloudformation", "describe-stack-resources", "--stack-name", STACK, "--query",
               f"StackResources[?ResourceType=='AWS::Lambda::Function' && starts_with(LogicalResourceId,'{prefix}')].PhysicalResourceId",
               "--output", "text").strip()


def call(function, route, body=None, path=None):
    event = {"routeKey": route, "rawPath": route.split(" ")[1], "isBase64Encoded": False,
             "body": json.dumps(body) if body is not None else None, "pathParameters": path,
             "requestContext": {"authorizer": {"jwt": {"claims": {"sub": SUB, "cognito:username": SUB}, "scopes": []}}}}
    with open("/tmp/ah-event.json", "w") as f:
        json.dump(event, f)
    aws("lambda", "invoke", "--function-name", function, "--cli-binary-format", "raw-in-base64-out",
        "--payload", "file:///tmp/ah-event.json", "/tmp/ah-out.json")
    res = json.load(open("/tmp/ah-out.json"))
    return res.get("statusCode"), json.loads(res.get("body") or "{}")


def check(name, cond, detail=""):
    global ok
    ok &= bool(cond)
    print(f"{'✅' if cond else '❌'} {name}{(' · ' + detail) if detail else ''}")


web, api = out("WebUrl"), out("ApiUrl")
voice, data, account = fn("VoiceFn"), fn("DataFn"), fn("AccountFn")

html = urllib.request.urlopen(web).read().decode()
check("Website served by CloudFront", "AfterHours" in html, web)
cfg = json.loads(urllib.request.urlopen(web + "/config.json").read())
check("Website configured for AWS (not demo)", cfg.get("mode") == "aws" and cfg.get("apiUrl") == api, cfg.get("apiUrl", ""))
try:
    urllib.request.urlopen(api + "/profile")
    check("API rejects requests without a Cognito token", False)
except urllib.error.HTTPError as e:
    check("API rejects requests without a Cognito token", e.code == 401, f"HTTP {e.code}")

sentence = "It gets dark so early now, and I have stopped going out after work. I want my evenings to feel lighter."
aws("polly", "synthesize-speech", "--engine", "neural", "--voice-id", "Olivia", "--output-format", "pcm",
    "--sample-rate", "16000", "--text", sentence, "/tmp/ah-speech.pcm")
pcm = open("/tmp/ah-speech.pcm", "rb").read()
print(f"   (spoken test sentence: {len(pcm) / 32000:.1f}s of 16 kHz audio)")

s, r = call(data, "PUT /profile", {"name": "Live Check", "ageRange": "25-34", "language": "en-US"})
check("Profile saved to DynamoDB", s == 200)

t0 = time.time()
s, r = call(voice, "POST /transcribe", {"audio": base64.b64encode(pcm).decode()})
transcript = r.get("transcript", "")
check("Amazon Transcribe turned speech into text", s == 200 and "dark" in transcript.lower(), f"{time.time() - t0:.1f}s · “{transcript}”")

t0 = time.time()
s, r = call(voice, "POST /chat", {"message": transcript or sentence, "source": "voice", "speak": True})
reply = (r.get("reply") or {}).get("text", "")
audio = base64.b64decode((r.get("audio") or {}).get("base64", "") or b"")
conv = r.get("conversationId")
check("Amazon Bedrock replied", s == 200 and len(reply) > 20, f"{time.time() - t0:.1f}s · “{reply[:160]}”")
check("Amazon Polly spoke the reply", len(audio) > 5000 and audio[:3] in (b"ID3", b"\xff\xfb", b"\xff\xf3", b"\xff\xf2"), f"{len(audio)} bytes of MP3")

s, r = call(voice, "POST /reflections/summarize", {"conversationId": conv})
check("Bedrock drafted a reflection summary", s == 200 and r.get("summary"), f"“{r.get('title', '')}” · {r.get('mood', '')}")

s, r = call(data, "POST /journal", {"title": r.get("title") or "Live check", "summary": r.get("summary"), "mood": r.get("mood"), "kind": "conversation", "conversationId": conv, "body": transcript})
jid = (r.get("item") or {}).get("id")
check("Reflection saved", s == 201 and jid)
s, r = call(data, "GET /journal")
check("Reflection persists in DynamoDB journal", s == 200 and any(i["id"] == jid for i in r.get("items", [])))
s, r = call(data, "GET /progress")
check("Progress counts the conversation and reflection", s == 200 and r["todayTasks"]["talk"] and r["todayTasks"]["reflection"])

future = time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime(time.time() + 30 * 86400))
s, r = call(data, "POST /journal", {"title": "Dear spring me", "body": "secret-spring-words", "kind": "capsule", "unlockAt": future})
s2, r2 = call(data, "GET /journal")
letter = next((i for i in r2.get("items", []) if i.get("kind") == "capsule"), {})
check("Letter to Spring sealed on the server", s == 201 and letter.get("locked") and "secret-spring-words" not in json.dumps(r2))

s, r = call(voice, "POST /reframe", {"thought": "I messed up one presentation so everyone thinks I am useless"})
check("Bedrock reframed a thought (CBT skill)", s == 200 and r.get("reframe"), f"“{r.get('reframe', '')[:110]}”")
s, r = call(voice, "POST /quests/plan", {"goal": "get more daylight this winter"})
steps = r.get("steps") or []
check("Bedrock planned a Winter Quest", s == 200 and len(steps) >= 3, f"“{r.get('title', '')}” · {len(steps)} steps")
s, r = call(data, "POST /quests", {"title": r.get("title") or "Quest", "steps": [{"text": t} for t in steps[:4]]})
qid = (r.get("item") or {}).get("id")
s, r = call(data, "PUT /quests/{id}", {"done": [True] * min(4, len(steps))}, {"id": qid})
check("Quest saved and completed in DynamoDB", s == 200 and (r.get("item") or {}).get("completedAt"))

s, r = call(voice, "POST /insights/weekly")
check("Bedrock weekly insight", s == 200 and r.get("headline") and not r.get("empty"), f"“{r.get('headline', '')}”")

s, r = call(account, "DELETE /data")
s2, r2 = call(data, "GET /journal")
check("Data deletion removes everything for the user", s == 200 and s2 == 200 and not r2.get("items"), json.dumps(r.get("deleted")))

print("\nALL LIVE CHECKS PASSED" if ok else "\nSOME LIVE CHECKS FAILED")
sys.exit(0 if ok else 1)
