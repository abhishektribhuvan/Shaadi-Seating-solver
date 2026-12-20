import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand, QueryCommand, GetCommand } from '@aws-sdk/lib-dynamodb';
import { SFNClient, StartExecutionCommand } from '@aws-sdk/client-sfn';
import crypto from 'node:crypto';

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const sfn = new SFNClient({});

const EVENTS_TABLE = process.env.EVENTS_TABLE;
const STATE_MACHINE_ARN = process.env.STATE_MACHINE_ARN;

const json = (statusCode, body) => ({
  statusCode,
  headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
  body: JSON.stringify(body),
});

export const handler = async (event) => {
  const method = event.requestContext?.http?.method || 'GET';
  const path = event.rawPath || '/';
  const userId = event.headers?.['x-user-id'] || 'default_user';

  if (path === '/api/health') {
    return json(200, { status: 'ok', service: 'shaadi-seating-aws-lambda' });
  }

  if (path === '/api/events' && method === 'GET') {
    const out = await ddb.send(
      new QueryCommand({
        TableName: EVENTS_TABLE,
        KeyConditionExpression: 'userId = :u',
        ExpressionAttributeValues: { ':u': userId },
      })
    );
    return json(200, out.Items || []);
  }

  if (path === '/api/events' && method === 'POST') {
    const body = JSON.parse(event.body || '{}');
    const eventId = crypto.randomUUID();
    const item = {
      userId,
      eventId,
      name: body.name || 'Untitled Wedding',
      updatedAt: new Date().toISOString(),
    };
    await ddb.send(new PutCommand({ TableName: EVENTS_TABLE, Item: item }));
    return json(201, { id: eventId, name: item.name, unit: 'ft' });
  }

  const idMatch = path.match(/^\/api\/events\/([^/]+)\/(venue|layout|optimize)$/);
  if (idMatch) {
    const [, eventId, action] = idMatch;

    if (action === 'venue' && method === 'PUT') {
      const snapshot = JSON.parse(event.body || '{}');
      await ddb.send(
        new PutCommand({
          TableName: EVENTS_TABLE,
          Item: {
            userId,
            eventId,
            name: snapshot?.workspace?.venue?.name || 'Wedding Event',
            snapshot,
            updatedAt: new Date().toISOString(),
          },
        })
      );
      return json(200, { saved: true });
    }

    if (action === 'layout' && method === 'GET') {
      const res = await ddb.send(
        new GetCommand({ TableName: EVENTS_TABLE, Key: { userId, eventId } })
      );
      return json(200, res.Item?.snapshot || null);
    }

    if (action === 'optimize' && method === 'POST') {
      const exec = await sfn.send(
        new StartExecutionCommand({
          stateMachineArn: STATE_MACHINE_ARN,
          input: JSON.stringify({ userId, eventId, payload: JSON.parse(event.body || '{}') }),
        })
      );
      return json(202, { executionArn: exec.executionArn, status: 'STARTED' });
    }
  }

  return json(404, { error: 'Not found' });
};
