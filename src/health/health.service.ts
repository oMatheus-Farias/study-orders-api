import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { Injectable } from '@nestjs/common';

import { MongodbService } from '../infra/database/mongodb/mongodb.service';
import { PrismaService } from '../infra/database/prisma/prisma.service';
import { RedisService } from '../infra/database/redis/redis.service';

type DependencyCheckStatus = 'up' | 'down';

type HealthcheckResponse = {
  status: 'ok';
  updatedAt: string;
  uptimeSeconds: number;
};

type DependencyStatus = {
  status: DependencyCheckStatus;
  details?: Record<string, unknown>;
  error?: string;
};

type StatusResponse = {
  status: 'ok' | 'degraded';
  updatedAt: string;
  service: {
    name: string;
    version: string;
    environment: string;
    uptimeSeconds: number;
    pid: number;
  };
  dependencies: {
    postgres: DependencyStatus;
    redis: DependencyStatus;
    mongodb: DependencyStatus;
  };
};

@Injectable()
export class HealthService {
  private readonly serviceName = 'study-orders-api';
  private readonly serviceVersion = this.getPackageVersion();

  constructor(
    private readonly prismaService: PrismaService,
    private readonly redisService: RedisService,
    private readonly mongodbService: MongodbService,
  ) {}

  healthcheck(): HealthcheckResponse {
    return {
      status: 'ok',
      updatedAt: new Date().toISOString(),
      uptimeSeconds: Number(process.uptime().toFixed(3)),
    };
  }

  async status(): Promise<StatusResponse> {
    const [postgres, redis, mongodb] = await Promise.all([
      this.checkPostgres(),
      this.checkRedis(),
      this.checkMongo(),
    ]);

    const status: StatusResponse['status'] =
      postgres.status === 'up' && redis.status === 'up' && mongodb.status === 'up'
        ? 'ok'
        : 'degraded';

    return {
      status,
      updatedAt: new Date().toISOString(),
      service: {
        name: this.serviceName,
        version: this.serviceVersion,
        environment: process.env.NODE_ENV ?? 'development',
        uptimeSeconds: Number(process.uptime().toFixed(3)),
        pid: process.pid,
      },
      dependencies: {
        postgres,
        redis,
        mongodb,
      },
    };
  }

  private async checkPostgres(): Promise<DependencyStatus> {
    try {
      const databaseUrl = this.getRequiredEnv('DATABASE_URL');
      const databaseName = this.getDatabaseName(databaseUrl);

      const [versionResult, maxConnectionsResult, openedConnectionsResult] = await Promise.all([
        this.prismaService.$queryRaw<{ server_version: string }[]>`SHOW server_version;`,
        this.prismaService.$queryRaw<{ max_connections: string }[]>`SHOW max_connections;`,
        this.prismaService.$queryRaw<{ opened_connections: string }[]>`
          SELECT COUNT(*)::int AS opened_connections
          FROM pg_stat_activity
          WHERE datname = ${databaseName};
        `,
      ]);

      return {
        status: 'up',
        details: {
          version: versionResult[0]?.server_version ?? 'unknown',
          maxConnections: Number.parseInt(maxConnectionsResult[0]?.max_connections ?? '0', 10),
          openedConnections: Number.parseInt(
            openedConnectionsResult[0]?.opened_connections ?? '0',
            10,
          ),
          database: databaseName,
        },
      };
    } catch (error) {
      return {
        status: 'down',
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  private async checkRedis(): Promise<DependencyStatus> {
    try {
      const pong = await this.redisService.ping();

      return {
        status: pong === 'PONG' ? 'up' : 'down',
        details: {
          response: pong,
        },
      };
    } catch (error) {
      return {
        status: 'down',
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  private async checkMongo(): Promise<DependencyStatus> {
    try {
      await this.mongodbService.ping();

      return {
        status: 'up',
      };
    } catch (error) {
      return {
        status: 'down',
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  private getRequiredEnv(name: string): string {
    const value = process.env[name]?.trim();

    if (!value) {
      throw new Error(`Missing required environment variable: ${name}`);
    }

    return value;
  }

  private getDatabaseName(databaseUrl: string): string {
    try {
      return new URL(databaseUrl).pathname.replace(/^\//, '') || 'postgres';
    } catch {
      return 'postgres';
    }
  }

  private getPackageVersion(): string {
    try {
      const packageJson = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8')) as {
        version?: string;
      };

      return packageJson.version ?? 'unknown';
    } catch {
      return 'unknown';
    }
  }
}

export type { HealthcheckResponse, StatusResponse };
