#!/usr/bin/env bash
# One-shot AfterHours deploy for AWS CloudShell (or any machine with Node 22+ (auto-installed if missing), git and AWS credentials).
set -euo pipefail
BRANCH="${AFTERHOURS_BRANCH:-feature/afterhours-app}"
REGION="${AWS_REGION:-${AWS_DEFAULT_REGION:-us-east-1}}"
DIR="${AFTERHOURS_DIR:-/tmp/afterhours}"
export AWS_REGION="$REGION" AWS_DEFAULT_REGION="$REGION" CDK_DEFAULT_REGION="$REGION" CDK_DISABLE_CLI_TELEMETRY=true

echo "▶ Checking AWS identity…"
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
export CDK_DEFAULT_ACCOUNT="$ACCOUNT"
echo "  account $ACCOUNT · region $REGION"

NODE_MAJOR=$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)
if [ "$NODE_MAJOR" -lt 22 ]; then
  echo "▶ Node $(node -v 2>/dev/null || echo none) found; fetching Node 22 into /tmp…"
  ARCH=$(uname -m); case "$ARCH" in x86_64) NA=x64;; aarch64|arm64) NA=arm64;; *) NA=x64;; esac
  NV=$(curl -fsSL https://nodejs.org/dist/latest-v22.x/SHASUMS256.txt | grep -o "node-v22[^ ]*-linux-$NA.tar.xz" | head -1)
  mkdir -p /tmp/node22 && curl -fsSL "https://nodejs.org/dist/latest-v22.x/$NV" | tar -xJ -C /tmp/node22 --strip-components=1
  export PATH="/tmp/node22/bin:$PATH"
fi
echo "  node $(node -v)"

echo "▶ Finding a Bedrock model that works in $REGION…"
MODEL="${BEDROCK_MODEL_ID:-}"
if [ -z "$MODEL" ]; then
  for m in apac.amazon.nova-lite-v1:0 au.amazon.nova-lite-v1:0 us.amazon.nova-lite-v1:0 eu.amazon.nova-lite-v1:0 amazon.nova-lite-v1:0 \
           global.amazon.nova-2-lite-v1:0 apac.amazon.nova-micro-v1:0 au.anthropic.claude-haiku-4-5-20251001-v1:0 \
           apac.anthropic.claude-3-haiku-20240307-v1:0 global.anthropic.claude-haiku-4-5-20251001-v1:0; do
    if aws bedrock-runtime converse --region "$REGION" --model-id "$m" \
         --messages '[{"role":"user","content":[{"text":"Say hi in two words."}]}]' \
         --inference-config '{"maxTokens":10}' --query 'output.message.content[0].text' --output text >/dev/null 2>&1; then
      MODEL="$m"; break
    fi
  done
fi
if [ -z "$MODEL" ]; then
  echo "  ⚠ No Bedrock model answered in $REGION. Deploying with apac.amazon.nova-lite-v1:0; chat will fail until Bedrock access is available."
  MODEL="apac.amazon.nova-lite-v1:0"
else
  echo "  using $MODEL"
fi

echo "▶ Fetching code ($BRANCH)…"
rm -rf "$DIR" && git clone --depth 1 -b "$BRANCH" https://github.com/ShambhaviCode/AfterHours "$DIR"
cd "$DIR"

echo "▶ Installing dependencies…"
npm ci --no-audit --no-fund --cache /tmp/npm-cache

echo "▶ Testing and building…"
npm test
npm run build

echo "▶ Bootstrapping CDK (only creates resources the first time)…"
if ! aws cloudformation describe-stacks --stack-name CDKToolkit >/dev/null 2>&1; then
  (cd infra && npx cdk bootstrap "aws://$ACCOUNT/$REGION")
else
  echo "  already bootstrapped"
fi

if aws cloudformation describe-stacks --stack-name AfterHours >/dev/null 2>&1; then
  echo "▶ Existing AfterHours stack found: updating it in place."
fi

echo "▶ Deploying AfterHours…"
(cd infra && npx cdk deploy AfterHours --require-approval never -c bedrockModelId="$MODEL" --outputs-file ../cdk-outputs.json)

URL=$(node -e 'console.log(require("./cdk-outputs.json").AfterHours.WebUrl)')
echo
echo "✅ AfterHours is live: $URL"
