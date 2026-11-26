import { createHash, randomBytes } from 'node:crypto';
import {
  ConflictException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import * as argon2 from 'argon2';
import type { Model } from 'mongoose';
import { UserRole } from '@dmarket/auth';
import { createDomainEvent } from '@dmarket/event-contracts';
import { EVENT_PUBLISHER, type EventPublisher } from '@dmarket/messaging';
import { loadAuthEnv } from '../../../config/auth.env';
import type { LoginDto, RegisterDto } from '../dto/auth.dto';
import { AuthUser, type AuthUserDocument } from '../schemas/auth-user.schema';
import { RefreshSession, type RefreshSessionDocument } from '../schemas/refresh-session.schema';
import { JwtKeyService } from './jwt-key.service';

export interface AuthTokensResult {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    email: string;
    name: string;
    role: UserRole;
  };
}

@Injectable()
export class AuthenticationService {
  private readonly env = loadAuthEnv();

  constructor(
    @InjectModel(AuthUser.name) private readonly userModel: Model<AuthUserDocument>,
    @InjectModel(RefreshSession.name)
    private readonly sessionModel: Model<RefreshSessionDocument>,
    private readonly jwtKeyService: JwtKeyService,
    @Inject(EVENT_PUBLISHER) private readonly eventPublisher: EventPublisher,
  ) {}

  private hashToken(rawToken: string): string {
    return createHash('sha256').update(rawToken).digest('hex');
  }

  async register(dto: RegisterDto, correlationId: string) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const existing = await this.userModel.findOne({ email: normalizedEmail }).lean();
    if (existing) {
      throw new ConflictException('Unable to complete registration with the provided details');
    }

    const passwordHash = await argon2.hash(dto.password, { type: argon2.argon2id });
    const created = await this.userModel.create({
      email: normalizedEmail,
      name: dto.name.trim(),
      passwordHash,
      role: UserRole.CUSTOMER,
    });

    await this.eventPublisher.publish(
      createDomainEvent('user.registered', 'auth-service', correlationId, {
        userId: created.id,
        email: created.email,
        role: created.role,
      }),
    );

    return {
      id: created.id,
      email: created.email,
      name: created.name,
      role: created.role,
    };
  }

  async login(dto: LoginDto): Promise<AuthTokensResult> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const user = await this.userModel.findOne({ email: normalizedEmail });

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new UnauthorizedException('Account temporarily locked due to failed attempts');
    }

    const valid = await argon2.verify(user.passwordHash, dto.password);
    if (!valid) {
      const nextAttempts = user.failedLoginAttempts + 1;
      user.failedLoginAttempts = nextAttempts;
      if (nextAttempts >= 5) {
        user.lockedUntil = new Date(Date.now() + 15 * 60 * 1000);
      }
      await user.save();
      throw new UnauthorizedException('Invalid credentials');
    }

    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    await user.save();

    return this.issueSessionTokens(user);
  }

  async refresh(rawRefreshToken: string): Promise<AuthTokensResult> {
    if (!rawRefreshToken) {
      throw new UnauthorizedException('Refresh token is required');
    }

    const tokenHash = this.hashToken(rawRefreshToken);
    const session = await this.sessionModel.findOne({ tokenHash });

    if (!session || session.revokedAt || session.expiresAt < new Date()) {
      if (session && !session.revokedAt) {
        session.revokedAt = new Date();
        await session.save();
      }
      throw new UnauthorizedException('Invalid or expired refresh session');
    }

    const user = await this.userModel.findById(session.userId);
    if (!user) {
      throw new UnauthorizedException('Account not found');
    }

    const nextTokens = await this.issueSessionTokens(user);
    session.revokedAt = new Date();
    session.replacedByTokenHash = this.hashToken(nextTokens.refreshToken);
    await session.save();

    return nextTokens;
  }

  async logout(rawRefreshToken?: string): Promise<void> {
    if (!rawRefreshToken) {
      return;
    }
    const tokenHash = this.hashToken(rawRefreshToken);
    await this.sessionModel.updateOne({ tokenHash }, { $set: { revokedAt: new Date() } });
  }

  private async issueSessionTokens(user: AuthUserDocument): Promise<AuthTokensResult> {
    const accessToken = await this.jwtKeyService.signAccessToken(
      user.id,
      user.email,
      user.role,
    );
    const refreshToken = randomBytes(48).toString('base64url');
    const expiresAt = new Date(Date.now() + this.env.REFRESH_TOKEN_TTL_DAYS * 86400 * 1000);

    await this.sessionModel.create({
      userId: user._id,
      tokenHash: this.hashToken(refreshToken),
      expiresAt,
    });

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    };
  }
}
