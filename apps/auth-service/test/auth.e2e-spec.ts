import { INestApplication } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { GlobalHttpExceptionFilter } from '@dmarket/common';
import { createGlobalValidationPipe } from '@dmarket/validation';
import { AuthenticationModule } from '../src/modules/authentication/authentication.module';

describe('Auth Service (e2e)', () => {
  let app: INestApplication;
  let mongod: MongoMemoryServer;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    const moduleRef = await Test.createTestingModule({
      imports: [
        MongooseModule.forRoot(mongod.getUri(), { dbName: 'DMarket_auth_test' }),
        AuthenticationModule,
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(createGlobalValidationPipe());
    app.useGlobalFilters(new GlobalHttpExceptionFilter());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    await mongod.stop();
  });

  it('registers, logs in, validates /me, rotates refresh token, and logs out', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ name: 'Priya Nair', email: 'priya@dmarket.in', password: 'Password#123' })
      .expect(201);

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'priya@dmarket.in', password: 'Password#123' })
      .expect(200);

    const accessToken = loginRes.body.data.accessToken as string;
    const cookies = (loginRes.headers['set-cookie'] as unknown as string[] | undefined) ?? [];
    expect(accessToken).toBeTruthy();
    expect(cookies.length).toBeGreaterThan(0);

    const meRes = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
    expect(meRes.body.data.email).toBe('priya@dmarket.in');

    const refreshRes = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookies)
      .expect(200);
    expect(refreshRes.body.data.accessToken).toBeTruthy();

    const rotatedCookies =
      (refreshRes.headers['set-cookie'] as unknown as string[] | undefined) ?? [];
    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Cookie', rotatedCookies)
      .expect(200);
  });
});
