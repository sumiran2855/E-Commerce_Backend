import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MessagingModule } from '@dmarket/messaging';
import { AuthenticationController } from './controllers/authentication.controller';
import { AuthUser, AuthUserSchema } from './schemas/auth-user.schema';
import {
  EmailVerificationOtp,
  EmailVerificationOtpSchema,
} from './schemas/email-verification-otp.schema';
import { RefreshSession, RefreshSessionSchema } from './schemas/refresh-session.schema';
import { AuthenticationService } from './services/authentication.service';
import { JwtKeyService } from './services/jwt-key.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: AuthUser.name, schema: AuthUserSchema },
      { name: RefreshSession.name, schema: RefreshSessionSchema },
      { name: EmailVerificationOtp.name, schema: EmailVerificationOtpSchema },
    ]),
    MessagingModule.forRoot({
      serviceName: 'auth-service',
      rabbitMqUrl:
        process.env['NODE_ENV'] === 'test' ? undefined : process.env['RABBITMQ_URL'],
      exchange: process.env['RABBITMQ_EXCHANGE'],
    }),
  ],
  controllers: [AuthenticationController],
  providers: [AuthenticationService, JwtKeyService],
  exports: [JwtKeyService],
})
export class AuthenticationModule {}
