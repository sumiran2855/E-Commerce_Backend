import { DynamicModule } from '@nestjs/common';
import { MongooseModule, type MongooseModuleOptions } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';

export interface DatabaseModuleOptions {
  uri: string;
  dbName: string;
}

export function createDatabaseModule(options: DatabaseModuleOptions): DynamicModule {
  const isProd = process.env['NODE_ENV'] === 'production';

  const moduleOptions = {
    dbName: options.dbName,
    lazyConnection: !isProd,
    maxPoolSize: 20,
    minPoolSize: 2,
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 30000,
    connectionFactory: (connection: Connection) => {
      if (!isProd) {
        connection.on('error', (err: Error) => {
          console.warn(`[Database:${options.dbName}] MongoDB unavailable (${err.message})`);
        });
        void connection.asPromise().catch(() => {
          // Handled via connection error listener in development mode
        });
      }
      return connection;
    },
  } as MongooseModuleOptions;

  return MongooseModule.forRoot(options.uri, moduleOptions);
}

export function isMongoConnected(connection?: Connection): boolean {
  return Boolean(connection && connection.readyState === 1);
}
