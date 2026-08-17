import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';

import { PrismaService } from '../infra/database/prisma/prisma.service';
import { RabbitmqService } from '../infra/messaging/rabbitmq/rabbitmq.service';

@Injectable()
export class OrderCreatedOutboxPublisherService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OrderCreatedOutboxPublisherService.name);
  private readonly pollIntervalMs = this.getNumberEnv('OUTBOX_PUBLISHER_INTERVAL_MS', 1000);
  private readonly batchSize = this.getNumberEnv('OUTBOX_PUBLISHER_BATCH_SIZE', 10);
  private readonly maxAttempts = this.getNumberEnv('OUTBOX_MAX_ATTEMPTS', 10);
  private readonly processingTimeoutMs = this.getNumberEnv(
    'OUTBOX_PROCESSING_TIMEOUT_MS',
    5 * 60 * 1000,
  );
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(
    private readonly prismaService: PrismaService,
    private readonly rabbitmqService: RabbitmqService,
  ) {}

  async onModuleInit(): Promise<void> {
    this.timer = setInterval(() => {
      void this.pollOnce();
    }, this.pollIntervalMs);

    void this.pollOnce();
    this.logger.log('Outbox publisher started');
  }

  async onModuleDestroy(): Promise<void> {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private async pollOnce(): Promise<void> {
    if (this.running) {
      return;
    }

    this.running = true;
    const staleBefore = new Date(Date.now() - this.processingTimeoutMs);

    try {
      const pendingEvents = await this.prismaService.outboxEvent.findMany({
        where: {
          OR: [
            { status: 'PENDING' },
            {
              status: 'PROCESSING',
              lockedAt: {
                lt: staleBefore,
              },
            },
          ],
        },
        orderBy: { createdAt: 'asc' },
        take: this.batchSize,
      });

      for (const event of pendingEvents) {
        const claimed = await this.prismaService.outboxEvent.updateMany({
          where: {
            id: event.id,
            OR: [
              { status: 'PENDING' },
              {
                status: 'PROCESSING',
                lockedAt: {
                  lt: staleBefore,
                },
              },
            ],
          },
          data: {
            status: 'PROCESSING',
            attempts: {
              increment: 1,
            },
            lockedAt: new Date(),
            lastError: null,
          },
        });

        if (claimed.count === 0) {
          continue;
        }

        try {
          await this.rabbitmqService.emit(
            event.routingKey,
            event.payload as Record<string, unknown>,
          );

          await this.prismaService.outboxEvent.update({
            where: { id: event.id },
            data: {
              status: 'PUBLISHED',
              publishedAt: new Date(),
              lockedAt: null,
              lastError: null,
            },
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Unknown error';
          const attempts = event.attempts + 1;

          this.logger.error(
            `Failed to publish outbox event ${event.id}`,
            error instanceof Error ? error.stack : undefined,
          );

          await this.prismaService.outboxEvent.update({
            where: { id: event.id },
            data: {
              status: attempts >= this.maxAttempts ? 'FAILED' : 'PENDING',
              lockedAt: null,
              lastError: message,
            },
          });
        }
      }
    } catch (error) {
      this.logger.error(
        'Outbox publisher loop failed',
        error instanceof Error ? error.stack : undefined,
      );
    } finally {
      this.running = false;
    }
  }

  private getNumberEnv(name: string, fallback: number): number {
    const value = Number(process.env[name] ?? fallback);

    return Number.isFinite(value) && value > 0 ? value : fallback;
  }
}
