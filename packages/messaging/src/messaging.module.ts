import { Global, Module, type DynamicModule } from '@nestjs/common';
import { EVENT_CONSUMER, EVENT_PUBLISHER, InMemoryEventBusAdapter } from './index';
import { RabbitMqEventBus } from './rabbitmq.adapter';

export interface MessagingModuleOptions {
  serviceName: string;
  rabbitMqUrl?: string;
  exchange?: string;
  prefetch?: number;
  maxRetries?: number;
}

@Global()
@Module({})
export class MessagingModule {
  static forRoot(options: MessagingModuleOptions): DynamicModule {
    const bus = options.rabbitMqUrl
      ? new RabbitMqEventBus({
          url: options.rabbitMqUrl,
          serviceName: options.serviceName,
          exchange: options.exchange,
          prefetch: options.prefetch,
          maxRetries: options.maxRetries,
        })
      : new InMemoryEventBusAdapter();

    return {
      module: MessagingModule,
      providers: [
        {
          provide: EVENT_PUBLISHER,
          useValue: bus,
        },
        {
          provide: EVENT_CONSUMER,
          useValue: bus,
        },
      ],
      exports: [EVENT_PUBLISHER, EVENT_CONSUMER],
    };
  }
}
