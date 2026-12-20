import * as path from 'path';
import * as fs from 'fs';
import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as s3deploy from 'aws-cdk-lib/aws-s3-deployment';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as apigw from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import { HttpUserPoolAuthorizer } from 'aws-cdk-lib/aws-apigatewayv2-authorizers';

const ROUTES: { method: apigw.HttpMethod; path: string; fn: 'voice' | 'data' | 'account' }[] = [
  { method: apigw.HttpMethod.POST, path: '/transcribe', fn: 'voice' },
  { method: apigw.HttpMethod.POST, path: '/chat', fn: 'voice' },
  { method: apigw.HttpMethod.POST, path: '/speak', fn: 'voice' },
  { method: apigw.HttpMethod.POST, path: '/reflections/summarize', fn: 'voice' },
  { method: apigw.HttpMethod.GET, path: '/prompt/daily', fn: 'voice' },
  { method: apigw.HttpMethod.POST, path: '/insights/weekly', fn: 'voice' },
  { method: apigw.HttpMethod.POST, path: '/reframe', fn: 'voice' },
  { method: apigw.HttpMethod.POST, path: '/quests/plan', fn: 'voice' },
  { method: apigw.HttpMethod.GET, path: '/quests', fn: 'data' },
  { method: apigw.HttpMethod.POST, path: '/quests', fn: 'data' },
  { method: apigw.HttpMethod.PUT, path: '/quests/{id}', fn: 'data' },
  { method: apigw.HttpMethod.DELETE, path: '/quests/{id}', fn: 'data' },
  { method: apigw.HttpMethod.GET, path: '/profile', fn: 'data' },
  { method: apigw.HttpMethod.PUT, path: '/profile', fn: 'data' },
  { method: apigw.HttpMethod.GET, path: '/conversations', fn: 'data' },
  { method: apigw.HttpMethod.GET, path: '/conversations/{id}', fn: 'data' },
  { method: apigw.HttpMethod.DELETE, path: '/conversations/{id}', fn: 'data' },
  { method: apigw.HttpMethod.GET, path: '/journal', fn: 'data' },
  { method: apigw.HttpMethod.POST, path: '/journal', fn: 'data' },
  { method: apigw.HttpMethod.PUT, path: '/journal/{id}', fn: 'data' },
  { method: apigw.HttpMethod.DELETE, path: '/journal/{id}', fn: 'data' },
  { method: apigw.HttpMethod.GET, path: '/journal/{id}/audio', fn: 'data' },
  { method: apigw.HttpMethod.POST, path: '/journal/audio-upload', fn: 'data' },
  { method: apigw.HttpMethod.POST, path: '/activities', fn: 'data' },
  { method: apigw.HttpMethod.GET, path: '/progress', fn: 'data' },
  { method: apigw.HttpMethod.DELETE, path: '/data', fn: 'account' },
  { method: apigw.HttpMethod.DELETE, path: '/account', fn: 'account' },
];

export class AfterHoursStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const retain = this.node.tryGetContext('retainData') === true || this.node.tryGetContext('retainData') === 'true';
    const removalPolicy = retain ? cdk.RemovalPolicy.RETAIN : cdk.RemovalPolicy.DESTROY;
    const modelId: string = this.node.tryGetContext('bedrockModelId');
    const localOrigins: string[] = this.node.tryGetContext('localOrigins') ?? [];
    const googleClientId: string | undefined = this.node.tryGetContext('googleClientId');
    const googleSecretName: string | undefined = this.node.tryGetContext('googleClientSecretName');

    /* ---------------- Data ---------------- */
    const table = new dynamodb.Table(this, 'Table', {
      partitionKey: { name: 'pk', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'sk', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      encryption: dynamodb.TableEncryption.AWS_MANAGED,
      pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: true },
      removalPolicy,
    });

    /* ---------------- Web hosting ---------------- */
    const webBucket = new s3.Bucket(this, 'WebBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    const headers = new cloudfront.ResponseHeadersPolicy(this, 'SecurityHeaders', {
      securityHeadersBehavior: {
        contentTypeOptions: { override: true },
        frameOptions: { frameOption: cloudfront.HeadersFrameOption.DENY, override: true },
        referrerPolicy: { referrerPolicy: cloudfront.HeadersReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN, override: true },
        strictTransportSecurity: { accessControlMaxAge: cdk.Duration.days(365), includeSubdomains: true, override: true },
      },
      customHeadersBehavior: {
        customHeaders: [{ header: 'Permissions-Policy', value: 'microphone=(self), camera=(), geolocation=()', override: true }],
      },
    });

    const distribution = new cloudfront.Distribution(this, 'Web', {
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(webBucket),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        responseHeadersPolicy: headers,
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
      },
      additionalBehaviors: {
        '/config.json': {
          origin: origins.S3BucketOrigin.withOriginAccessControl(webBucket),
          viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
          cachePolicy: cloudfront.CachePolicy.CACHING_DISABLED,
        },
      },
      defaultRootObject: 'index.html',
      errorResponses: [403, 404].map((httpStatus) => ({ httpStatus, responseHttpStatus: 200, responsePagePath: '/index.html', ttl: cdk.Duration.seconds(0) })),
    });
    const webOrigin = `https://${distribution.distributionDomainName}`;
    const allowedOrigins = [webOrigin, ...localOrigins];

    /* ---------------- Private audio (only user-approved recordings) ---------------- */
    const audioBucket = new s3.Bucket(this, 'AudioBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      versioned: false,
      removalPolicy,
      autoDeleteObjects: !retain,
      cors: [{ allowedMethods: [s3.HttpMethods.POST, s3.HttpMethods.GET], allowedOrigins, allowedHeaders: ['*'], maxAge: 3000 }],
    });

    /* ---------------- Identity ---------------- */
    const userPool = new cognito.UserPool(this, 'Users', {
      userPoolName: 'afterhours-users',
      selfSignUpEnabled: true,
      signInAliases: { email: true },
      autoVerify: { email: true },
      standardAttributes: { email: { required: true, mutable: true } },
      passwordPolicy: { minLength: 8, requireLowercase: true, requireDigits: true, requireUppercase: false, requireSymbols: false },
      accountRecovery: cognito.AccountRecovery.EMAIL_ONLY,
      userVerification: {
        emailSubject: 'Your AfterHours code',
        emailBody: 'Welcome to AfterHours. Your verification code is {####}',
        emailStyle: cognito.VerificationEmailStyle.CODE,
      },
      removalPolicy,
    });

    const providers = [cognito.UserPoolClientIdentityProvider.COGNITO];
    let google: cognito.UserPoolIdentityProviderGoogle | undefined;
    if (googleClientId && googleSecretName) {
      google = new cognito.UserPoolIdentityProviderGoogle(this, 'Google', {
        userPool,
        clientId: googleClientId,
        clientSecretValue: cdk.SecretValue.secretsManager(googleSecretName),
        scopes: ['openid', 'email', 'profile'],
        attributeMapping: { email: cognito.ProviderAttribute.GOOGLE_EMAIL, givenName: cognito.ProviderAttribute.GOOGLE_GIVEN_NAME },
      });
      providers.push(cognito.UserPoolClientIdentityProvider.GOOGLE);
    }

    const callbackUrls = allowedOrigins.map((o) => `${o}/`);
    const client = userPool.addClient('WebClient', {
      generateSecret: false,
      authFlows: { userSrp: true },
      preventUserExistenceErrors: true,
      supportedIdentityProviders: providers,
      oAuth: {
        flows: { authorizationCodeGrant: true },
        scopes: [cognito.OAuthScope.OPENID, cognito.OAuthScope.EMAIL, cognito.OAuthScope.PROFILE],
        callbackUrls,
        logoutUrls: callbackUrls,
      },
      idTokenValidity: cdk.Duration.hours(1),
      accessTokenValidity: cdk.Duration.hours(1),
      refreshTokenValidity: cdk.Duration.days(30),
    });
    if (google) client.node.addDependency(google);

    const domain = userPool.addDomain('Domain', {
      cognitoDomain: { domainPrefix: `afterhours-${cdk.Names.uniqueId(this).toLowerCase().replace(/[^a-z0-9]/g, '').slice(-12)}` },
    });

    /* ---------------- Compute ---------------- */
    const backendDist = path.join(__dirname, '../../backend/dist');
    if (!fs.existsSync(path.join(backendDist, 'handler.mjs'))) {
      throw new Error('Backend bundle missing. Run `npm run build -w backend` first.');
    }
    const code = lambda.Code.fromAsset(backendDist);
    const baseEnv = { TABLE_NAME: table.tableName, AUDIO_BUCKET: audioBucket.bucketName, NODE_OPTIONS: '--enable-source-maps' };

    const makeFn = (name: string, timeout: number, memory: number, extraEnv: Record<string, string> = {}) =>
      new lambda.Function(this, `${name}Fn`, {
        runtime: lambda.Runtime.NODEJS_22_X,
        architecture: lambda.Architecture.ARM_64,
        handler: 'handler.handler',
        code,
        timeout: cdk.Duration.seconds(timeout),
        memorySize: memory,
        environment: { ...baseEnv, ...extraEnv },
        logGroup: new logs.LogGroup(this, `${name}Logs`, { retention: logs.RetentionDays.ONE_MONTH, removalPolicy: cdk.RemovalPolicy.DESTROY }),
        tracing: lambda.Tracing.ACTIVE,
      });

    const voiceFn = makeFn('Voice', 29, 1024, { BEDROCK_MODEL_ID: modelId });
    const dataFn = makeFn('Data', 10, 512);
    const accountFn = makeFn('Account', 29, 512, { USER_POOL_ID: userPool.userPoolId });

    // Least privilege: each function gets only what its routes use.
    table.grantReadWriteData(voiceFn);
    table.grantReadWriteData(dataFn);
    table.grantReadWriteData(accountFn);

    audioBucket.grantPut(dataFn, 'users/*');
    audioBucket.grantRead(dataFn, 'users/*');
    audioBucket.grantDelete(dataFn, 'users/*');
    audioBucket.grantDelete(accountFn, 'users/*');
    accountFn.addToRolePolicy(
      new iam.PolicyStatement({ actions: ['s3:ListBucket'], resources: [audioBucket.bucketArn], conditions: { StringLike: { 's3:prefix': ['users/*'] } } }),
    );
    accountFn.addToRolePolicy(new iam.PolicyStatement({ actions: ['cognito-idp:AdminDeleteUser'], resources: [userPool.userPoolArn] }));

    const baseModel = modelId.replace(/^(us|eu|apac|global|jp|au)\./, '');
    const modelResources = [`arn:${this.partition}:bedrock:*::foundation-model/${baseModel}`];
    if (baseModel !== modelId) modelResources.push(`arn:${this.partition}:bedrock:${this.region}:${this.account}:inference-profile/${modelId}`);
    voiceFn.addToRolePolicy(new iam.PolicyStatement({ actions: ['bedrock:InvokeModel'], resources: modelResources }));
    voiceFn.addToRolePolicy(new iam.PolicyStatement({ actions: ['transcribe:StartStreamTranscription'], resources: ['*'] }));
    voiceFn.addToRolePolicy(new iam.PolicyStatement({ actions: ['polly:SynthesizeSpeech'], resources: ['*'] }));

    /* ---------------- API ---------------- */
    const api = new apigw.HttpApi(this, 'Api', {
      apiName: 'afterhours-api',
      corsPreflight: {
        allowOrigins: allowedOrigins,
        allowMethods: [apigw.CorsHttpMethod.GET, apigw.CorsHttpMethod.POST, apigw.CorsHttpMethod.PUT, apigw.CorsHttpMethod.DELETE],
        allowHeaders: ['authorization', 'content-type'],
        maxAge: cdk.Duration.hours(1),
      },
    });
    const stage = api.defaultStage!.node.defaultChild as apigw.CfnStage;
    stage.defaultRouteSettings = { throttlingBurstLimit: 50, throttlingRateLimit: 20 };
    const apiLogs = new logs.LogGroup(this, 'ApiAccessLogs', { retention: logs.RetentionDays.ONE_MONTH, removalPolicy: cdk.RemovalPolicy.DESTROY });
    stage.accessLogSettings = {
      destinationArn: apiLogs.logGroupArn,
      format: JSON.stringify({ requestId: '$context.requestId', route: '$context.routeKey', status: '$context.status', latency: '$context.integrationLatency', ip: '$context.identity.sourceIp' }),
    };

    const authorizer = new HttpUserPoolAuthorizer('CognitoAuthorizer', userPool, { userPoolClients: [client] });
    const integrations = {
      voice: new HttpLambdaIntegration('VoiceIntegration', voiceFn),
      data: new HttpLambdaIntegration('DataIntegration', dataFn),
      account: new HttpLambdaIntegration('AccountIntegration', accountFn),
    };
    for (const r of ROUTES) api.addRoutes({ path: r.path, methods: [r.method], integration: integrations[r.fn], authorizer });

    /* ---------------- Frontend + runtime config ---------------- */
    const appDist = path.join(__dirname, '../../app/dist');
    if (!fs.existsSync(path.join(appDist, 'index.html'))) {
      throw new Error('Frontend build missing. Run `npm run build -w app` first.');
    }
    const runtimeConfig = {
      mode: 'aws',
      region: this.region,
      apiUrl: api.apiEndpoint,
      userPoolId: userPool.userPoolId,
      userPoolClientId: client.userPoolClientId,
      oauthDomain: `${domain.domainName}.auth.${this.region}.amazoncognito.com`,
      googleEnabled: !!google,
    };
    new s3deploy.BucketDeployment(this, 'DeployWeb', {
      destinationBucket: webBucket,
      sources: [s3deploy.Source.asset(appDist, { exclude: ['config.json'] }), s3deploy.Source.jsonData('config.json', runtimeConfig)],
      distribution,
      distributionPaths: ['/*'],
      memoryLimit: 512,
    });

    new cdk.CfnOutput(this, 'WebUrl', { value: webOrigin });
    new cdk.CfnOutput(this, 'ApiUrl', { value: api.apiEndpoint });
    new cdk.CfnOutput(this, 'UserPoolId', { value: userPool.userPoolId });
    new cdk.CfnOutput(this, 'UserPoolClientId', { value: client.userPoolClientId });
    new cdk.CfnOutput(this, 'OAuthDomain', { value: runtimeConfig.oauthDomain });
    new cdk.CfnOutput(this, 'Region', { value: this.region });
    new cdk.CfnOutput(this, 'GoogleEnabled', { value: String(!!google) });
  }
}
