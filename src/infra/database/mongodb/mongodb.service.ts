import { Injectable, Logger, OnApplicationShutdown, OnModuleInit } from '@nestjs/common';
import { Collection, Db, Document, MongoClient } from 'mongodb';

import type { EventHistoryDocument } from './event-history.types';
import { MONGODB_EVENT_HISTORY_COLLECTION } from './mongodb.constants';

@Injectable()
export class MongodbService implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(MongodbService.name);
  private client: MongoClient | null = null;
  private database: Db | null = null;

  async onModuleInit(): Promise<void> {
    const url = this.getRequiredEnv('MONGODB_URL');
    const databaseName = this.getRequiredEnv('MONGODB_DB');

    this.client = new MongoClient(url);
    await this.client.connect();
    this.database = this.client.db(databaseName);
    await this.ensureIndexes();

    this.logger.log(`MongoDB connected to ${databaseName}`);
  }

  async onApplicationShutdown(): Promise<void> {
    if (!this.client) {
      return;
    }

    await this.client.close();
    this.logger.log('MongoDB disconnected');
  }

  collection<TSchema extends Document = EventHistoryDocument>(name: string): Collection<TSchema> {
    return this.getDatabase().collection<TSchema>(name);
  }

  async ping(): Promise<void> {
    await this.getDatabase().command({ ping: 1 });
  }

  private async ensureIndexes(): Promise<void> {
    const collection = this.collection<EventHistoryDocument>(MONGODB_EVENT_HISTORY_COLLECTION);

    await collection.createIndexes([
      { key: { eventId: 1 }, name: 'event_id_idx' },
      { key: { aggregateId: 1, createdAt: -1 }, name: 'aggregate_id_created_at_idx' },
      { key: { eventType: 1, createdAt: -1 }, name: 'event_type_created_at_idx' },
      { key: { status: 1, createdAt: -1 }, name: 'status_created_at_idx' },
    ]);
  }

  private getDatabase(): Db {
    if (!this.database) {
      throw new Error('MongoDB has not been initialized');
    }

    return this.database;
  }

  private getRequiredEnv(name: string): string {
    const value = process.env[name]?.trim();

    if (!value) {
      throw new Error(`Missing required environment variable: ${name}`);
    }

    return value;
  }
}
