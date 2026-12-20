#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { AfterHoursStack } from '../lib/afterhours-stack';

const app = new cdk.App();
new AfterHoursStack(app, 'AfterHours', {
  env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: process.env.CDK_DEFAULT_REGION ?? 'us-east-1' },
  description: 'AfterHours — voice-first AI wellbeing companion (Cognito, API Gateway, Lambda, Bedrock, Transcribe, Polly, DynamoDB, S3, CloudFront)',
});
