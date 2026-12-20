import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  DeleteCommand,
  BatchWriteCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import { randomBytes } from 'node:crypto';

export const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});

export const TABLE = () => {
  const t = process.env.TABLE_NAME;
  if (!t) throw new Error('TABLE_NAME is not configured');
  return t;
};

export const pk = (userId: string) => `USER#${userId}`;

/** Time-sortable id: 9 chars base36 millis + 6 random hex. */
export function newId(now = Date.now()): string {
  return now.toString(36).padStart(9, '0') + randomBytes(3).toString('hex');
}

export async function getItem<T>(userId: string, sk: string): Promise<T | undefined> {
  const res = await ddb.send(new GetCommand({ TableName: TABLE(), Key: { pk: pk(userId), sk } }));
  return res.Item as T | undefined;
}

export async function putItem(userId: string, sk: string, item: Record<string, unknown>) {
  await ddb.send(new PutCommand({ TableName: TABLE(), Item: { ...item, pk: pk(userId), sk } }));
}

export async function deleteItem(userId: string, sk: string) {
  await ddb.send(new DeleteCommand({ TableName: TABLE(), Key: { pk: pk(userId), sk } }));
}

export async function queryPrefix<T>(
  userId: string,
  prefix: string,
  opts: { limit?: number; newestFirst?: boolean } = {},
): Promise<T[]> {
  const out: T[] = [];
  let start: Record<string, unknown> | undefined;
  do {
    const res = await ddb.send(
      new QueryCommand({
        TableName: TABLE(),
        // DynamoDB rejects an empty string in key conditions, so "everything" queries by pk alone.
        KeyConditionExpression: prefix ? 'pk = :pk AND begins_with(sk, :p)' : 'pk = :pk',
        ExpressionAttributeValues: prefix ? { ':pk': pk(userId), ':p': prefix } : { ':pk': pk(userId) },
        ScanIndexForward: !opts.newestFirst,
        ExclusiveStartKey: start,
        Limit: opts.limit,
      }),
    );
    out.push(...((res.Items ?? []) as T[]));
    start = res.LastEvaluatedKey;
  } while (start && (!opts.limit || out.length < opts.limit));
  return opts.limit ? out.slice(0, opts.limit) : out;
}

export async function updateFields(userId: string, sk: string, fields: Record<string, unknown>) {
  const entries = Object.entries(fields).filter(([, v]) => v !== undefined);
  if (!entries.length) return;
  const names: Record<string, string> = {};
  const values: Record<string, unknown> = {};
  const sets = entries.map(([k, v], i) => {
    names[`#f${i}`] = k;
    values[`:v${i}`] = v;
    return `#f${i} = :v${i}`;
  });
  await ddb.send(
    new UpdateCommand({
      TableName: TABLE(),
      Key: { pk: pk(userId), sk },
      UpdateExpression: `SET ${sets.join(', ')}`,
      ExpressionAttributeNames: names,
      ExpressionAttributeValues: values,
      ConditionExpression: 'attribute_exists(pk)',
    }),
  );
}

/** Delete every item a user owns. Used by account deletion. */
export async function deleteAllForUser(userId: string): Promise<number> {
  const items = await queryPrefix<{ sk: string }>(userId, '');
  for (let i = 0; i < items.length; i += 25) {
    const chunk = items.slice(i, i + 25);
    let req: Record<string, any[]> | undefined = {
      [TABLE()]: chunk.map((it) => ({ DeleteRequest: { Key: { pk: pk(userId), sk: it.sk } } })),
    };
    for (let attempt = 0; req && Object.keys(req).length && attempt < 5; attempt++) {
      const res = await ddb.send(new BatchWriteCommand({ RequestItems: req }));
      req = res.UnprocessedItems as Record<string, any[]> | undefined;
    }
  }
  return items.length;
}

export function strip<T extends Record<string, unknown>>(item: T) {
  const { pk: _pk, sk: _sk, ...rest } = item;
  return rest;
}
