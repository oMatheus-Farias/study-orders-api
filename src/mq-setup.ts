import 'dotenv/config';

import { Logger } from '@nestjs/common';
import amqp from 'amqplib';

import {
  RABBITMQ_EVENTS_DLQ_EXCHANGE,
  RABBITMQ_EVENTS_EXCHANGE,
  RABBITMQ_EVENTS_RETRY_EXCHANGE,
  RABBITMQ_ORDER_CREATED_DLQ_EVENT,
  RABBITMQ_ORDER_CREATED_DLQ_QUEUE,
  RABBITMQ_ORDER_CREATED_DLX_POLICY,
  RABBITMQ_ORDER_CREATED_DLX_POLICY_PATTERN,
  RABBITMQ_ORDER_CREATED_QUEUE,
  RABBITMQ_ORDER_CREATED_RETRY_DELAY_MS,
  RABBITMQ_ORDER_CREATED_RETRY_POLICY,
  RABBITMQ_ORDER_CREATED_RETRY_POLICY_PATTERN,
  RABBITMQ_ORDER_CREATED_RETRY_QUEUE,
  RABBITMQ_ORDER_CREATED_ROUTING_KEY,
} from './infra/messaging/rabbitmq/rabbitmq.constants';

type RabbitMqPolicy = {
  pattern: string;
  definition: Record<string, unknown>;
  priority: number;
  'apply-to': 'queues';
};

async function bootstrap() {
  const logger = new Logger('RabbitMQSetup');
  const amqpUrl = process.env.RABBITMQ_URL ?? 'amqp://guest:guest@localhost:5672';
  const managementUrl = process.env.RABBITMQ_MANAGEMENT_URL ?? 'http://localhost:15672';
  const connection: any = await amqp.connect(amqpUrl);

  try {
    await ensureExchange(connection, RABBITMQ_EVENTS_EXCHANGE, 'direct');
    await ensureExchange(connection, RABBITMQ_EVENTS_RETRY_EXCHANGE, 'direct');
    await ensureExchange(connection, RABBITMQ_EVENTS_DLQ_EXCHANGE, 'direct');

    await ensureQueue(connection, RABBITMQ_ORDER_CREATED_QUEUE);
    await ensureQueue(connection, RABBITMQ_ORDER_CREATED_RETRY_QUEUE);
    await ensureQueue(connection, RABBITMQ_ORDER_CREATED_DLQ_QUEUE);

    await bindQueue(
      connection,
      RABBITMQ_ORDER_CREATED_QUEUE,
      RABBITMQ_EVENTS_EXCHANGE,
      RABBITMQ_ORDER_CREATED_ROUTING_KEY,
    );
    await bindQueue(
      connection,
      RABBITMQ_ORDER_CREATED_RETRY_QUEUE,
      RABBITMQ_EVENTS_RETRY_EXCHANGE,
      RABBITMQ_ORDER_CREATED_ROUTING_KEY,
    );
    await bindQueue(
      connection,
      RABBITMQ_ORDER_CREATED_DLQ_QUEUE,
      RABBITMQ_EVENTS_DLQ_EXCHANGE,
      RABBITMQ_ORDER_CREATED_DLQ_EVENT,
    );

    await putPolicy(managementUrl, RABBITMQ_ORDER_CREATED_DLX_POLICY, {
      pattern: RABBITMQ_ORDER_CREATED_DLX_POLICY_PATTERN,
      definition: {
        'dead-letter-exchange': RABBITMQ_EVENTS_RETRY_EXCHANGE,
        'dead-letter-routing-key': RABBITMQ_ORDER_CREATED_ROUTING_KEY,
      },
      priority: 10,
      'apply-to': 'queues',
    });

    await putPolicy(managementUrl, RABBITMQ_ORDER_CREATED_RETRY_POLICY, {
      pattern: RABBITMQ_ORDER_CREATED_RETRY_POLICY_PATTERN,
      definition: {
        'message-ttl': RABBITMQ_ORDER_CREATED_RETRY_DELAY_MS,
        'dead-letter-exchange': RABBITMQ_EVENTS_EXCHANGE,
        'dead-letter-routing-key': RABBITMQ_ORDER_CREATED_ROUTING_KEY,
      },
      priority: 10,
      'apply-to': 'queues',
    });

    logger.log('RabbitMQ topology created');
  } finally {
    await connection.close();
  }
}

async function ensureQueue(connection: any, queueName: string): Promise<void> {
  await withChannel(connection, async (channel) => {
    await channel.assertQueue(queueName, { durable: true });
  });
}

async function ensureExchange(
  connection: any,
  exchangeName: string,
  exchangeType: 'direct' | 'fanout' | 'topic' | 'headers',
): Promise<void> {
  await withChannel(connection, async (channel) => {
    await channel.assertExchange(exchangeName, exchangeType, { durable: true });
  });
}

async function bindQueue(
  connection: any,
  queueName: string,
  exchangeName: string,
  routingKey: string,
): Promise<void> {
  await withChannel(connection, async (channel) => {
    await channel.bindQueue(queueName, exchangeName, routingKey);
  });
}

async function withChannel(connection: any, run: (channel: any) => Promise<void>): Promise<void> {
  const channel = await connection.createChannel();

  try {
    await run(channel);
  } finally {
    await channel.close().catch(() => undefined);
  }
}

async function putPolicy(
  managementUrl: string,
  name: string,
  policy: RabbitMqPolicy,
): Promise<void> {
  const response = await fetch(`${managementUrl}/api/policies/%2F/${encodeURIComponent(name)}`, {
    method: 'PUT',
    headers: {
      Authorization: `Basic ${Buffer.from('guest:guest').toString('base64')}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(policy),
  });

  if (!response.ok) {
    throw new Error(
      `Failed to upsert RabbitMQ policy ${name}: ${response.status} ${response.statusText}`,
    );
  }
}

void bootstrap();
