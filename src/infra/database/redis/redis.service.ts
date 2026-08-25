import { Injectable, Logger, OnApplicationShutdown, OnModuleInit } from '@nestjs/common';
import { createClient, RedisClientType } from 'redis';

@Injectable()
export class RedisService implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(RedisService.name);
  private client!: RedisClientType;

  async onModuleInit(): Promise<void> {
    this.client = this.createClient();

    this.client.on('error', (error) => {
      this.logger.error('Redis connection error', error.stack);
    });

    await this.client.connect();
    this.logger.log('Redis connected');
  }

  async onApplicationShutdown(): Promise<void> {
    if (!this.client?.isOpen) {
      return;
    }

    await this.client.quit();
    this.logger.log('Redis disconnected');
  }

  async get<T>(key: string): Promise<T | null> {
    const value = await this.client.get(key);

    if (value === null) {
      return null;
    }

    try {
      return JSON.parse(value) as T;
    } catch {
      return value as T;
    }
  }

  async set<T>(key: string, value: T, ttlSeconds?: number): Promise<void> {
    const ttl = ttlSeconds ?? this.getDefaultTtlSeconds();

    await this.client.set(key, JSON.stringify(value), {
      EX: ttl,
    });
  }

  async delete(key: string): Promise<number> {
    return await this.client.del(key);
  }

  async ping(): Promise<string> {
    return await this.client.ping();
  }

  private createClient(): RedisClientType {
    const redisUrl = process.env.REDIS_URL;

    if (redisUrl) {
      return createClient({ url: redisUrl });
    }

    return createClient({
      socket: {
        host: process.env.REDIS_HOST ?? 'localhost',
        port: Number(process.env.REDIS_PORT ?? 6379),
      },
    });
  }

  private getDefaultTtlSeconds(): number {
    const ttl = Number(process.env.REDIS_TTL_SECONDS ?? 60);

    return Number.isFinite(ttl) && ttl > 0 ? ttl : 60;
  }
}
