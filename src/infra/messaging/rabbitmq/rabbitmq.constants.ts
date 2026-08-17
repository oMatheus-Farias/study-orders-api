export const RABBITMQ_CLIENT = Symbol('RABBITMQ_CLIENT');
export const RABBITMQ_DLQ_CLIENT = Symbol('RABBITMQ_DLQ_CLIENT');

export const RABBITMQ_ORDER_CREATED_EVENT = 'order.created';
export const RABBITMQ_ORDER_CREATED_ROUTING_KEY = RABBITMQ_ORDER_CREATED_EVENT;
export const RABBITMQ_ORDER_CREATED_DLQ_EVENT = 'order.created.dlq';

export const RABBITMQ_EVENTS_EXCHANGE = 'study-orders.events';
export const RABBITMQ_EVENTS_RETRY_EXCHANGE = 'study-orders.events.retry';
export const RABBITMQ_EVENTS_DLQ_EXCHANGE = 'study-orders.events.dlx';

export const RABBITMQ_ORDER_CREATED_QUEUE = 'study-orders.orders.created';
export const RABBITMQ_ORDER_CREATED_RETRY_QUEUE = 'study-orders.orders.created.retry';
export const RABBITMQ_ORDER_CREATED_DLQ_QUEUE = 'study-orders.orders.created.dlq';

export const RABBITMQ_ORDER_CREATED_MAX_RETRIES = 3;
export const RABBITMQ_ORDER_CREATED_RETRY_DELAY_MS = 5000;

export const RABBITMQ_ORDER_CREATED_DLX_POLICY = 'study-orders.orders.created.dlx-policy';
export const RABBITMQ_ORDER_CREATED_RETRY_POLICY = 'study-orders.orders.created.retry-policy';

export const RABBITMQ_ORDER_CREATED_DLX_POLICY_PATTERN = '^study-orders\\.orders\\.created$';
export const RABBITMQ_ORDER_CREATED_RETRY_POLICY_PATTERN =
  '^study-orders\\.orders\\.created\\.retry$';
