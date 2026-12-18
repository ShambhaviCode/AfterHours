import { ListObjectsV2Command, DeleteObjectsCommand } from '@aws-sdk/client-s3';
import { CognitoIdentityProviderClient, AdminDeleteUserCommand } from '@aws-sdk/client-cognito-identity-provider';
import { deleteAllForUser } from '../lib/db.js';
import { json, log, type ApiEvent } from '../lib/http.js';
import { s3, userPrefix } from './data.js';

export const cognito = new CognitoIdentityProviderClient({});

async function purgeAudio(userId: string): Promise<number> {
  const Bucket = process.env.AUDIO_BUCKET!;
  let token: string | undefined;
  let count = 0;
  do {
    const page = await s3.send(new ListObjectsV2Command({ Bucket, Prefix: userPrefix(userId), ContinuationToken: token }));
    const keys = (page.Contents ?? []).map((o) => ({ Key: o.Key! }));
    if (keys.length) {
      await s3.send(new DeleteObjectsCommand({ Bucket, Delete: { Objects: keys, Quiet: true } }));
      count += keys.length;
    }
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);
  return count;
}

/** DELETE /data — erase everything the person has stored, keep the login. */
export async function deleteData(userId: string) {
  const items = await deleteAllForUser(userId);
  const files = await purgeAudio(userId);
  log('info', 'data_deleted', { items, files });
  return json(200, { deleted: { items, files } });
}

/** DELETE /account — erase all data, then the Cognito user itself. */
export async function deleteAccount(userId: string, event: ApiEvent) {
  const items = await deleteAllForUser(userId);
  const files = await purgeAudio(userId);
  const claims = event.requestContext.authorizer.jwt.claims;
  const username = String(claims['cognito:username'] ?? claims['username'] ?? userId);
  await cognito.send(new AdminDeleteUserCommand({ UserPoolId: process.env.USER_POOL_ID!, Username: username }));
  log('info', 'account_deleted', { items, files });
  return json(200, { deleted: true });
}
