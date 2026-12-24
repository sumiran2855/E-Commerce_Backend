import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import * as argon2 from 'argon2';
import type { Model } from 'mongoose';
import { UserRole } from '@dmarket/auth';
import { INTERNAL_SERVICE_HEADER } from '@dmarket/common';
import { createDomainEvent } from '@dmarket/event-contracts';
import { EVENT_PUBLISHER, type EventPublisher } from '@dmarket/messaging';
import { loadAuthEnv } from '../../../config/auth.env';
import type {
  ChangePasswordDto,
  LoginDto,
  RegisterDto,
  ResendEmailOtpDto,
  VerifyEmailOtpDto,
} from '../dto/auth.dto';
import { AuthUser, type AuthUserDocument } from '../schemas/auth-user.schema';
import {
  EmailVerificationOtp,
  type EmailVerificationOtpDocument,
} from '../schemas/email-verification-otp.schema';
import { RefreshSession, type RefreshSessionDocument } from '../schemas/refresh-session.schema';
import { JwtKeyService } from './jwt-key.service';

const EMAIL_OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const EMAIL_OTP_COOLDOWN_MS = 30 * 1000; // 30 seconds
const EMAIL_OTP_MAX_ATTEMPTS = 5;

export interface AuthTokensResult {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    email: string;
    name: string;
    role: UserRole;
    isEmailVerified: boolean;
  };
}

export interface RegisterResult {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  isEmailVerified: boolean;
  verificationRequired: boolean;
  expiresInSeconds: number;
  devOtp?: string;
}

@Injectable()
export class AuthenticationService {
  private readonly logger = new Logger(AuthenticationService.name);
  private readonly env = loadAuthEnv();
  private readonly userServiceUrl = process.env['USER_SERVICE_URL'] ?? 'http://localhost:4002';
  private readonly internalSecret = process.env['INTERNAL_SERVICE_SECRET'] ?? '';

  constructor(
    @InjectModel(AuthUser.name) private readonly userModel: Model<AuthUserDocument>,
    @InjectModel(RefreshSession.name)
    private readonly sessionModel: Model<RefreshSessionDocument>,
    @InjectModel(EmailVerificationOtp.name)
    private readonly otpModel: Model<EmailVerificationOtpDocument>,
    private readonly jwtKeyService: JwtKeyService,
    @Inject(EVENT_PUBLISHER) private readonly eventPublisher: EventPublisher,
  ) {}

  private hashToken(rawToken: string): string {
    return createHash('sha256').update(rawToken).digest('hex');
  }

  private hashOtp(email: string, code: string): string {
    return createHash('sha256').update(`${email.trim().toLowerCase()}:${code}`).digest('hex');
  }

  private generateSixDigitOtp(): string {
    return randomInt(100000, 1000000).toString();
  }

  private async issueEmailVerificationOtp(
    user: AuthUserDocument,
    enforceCooldown = false,
  ): Promise<{ expiresInSeconds: number; devOtp?: string }> {
    const normalizedEmail = user.email.trim().toLowerCase();
    const now = new Date();

    if (enforceCooldown) {
      const latest = await this.otpModel
        .findOne({ email: normalizedEmail, consumedAt: null })
        .sort({ createdAt: -1 })
        .lean();

      if (latest && now.getTime() - new Date(latest.lastSentAt).getTime() < EMAIL_OTP_COOLDOWN_MS) {
        const waitSec = Math.ceil(
          (EMAIL_OTP_COOLDOWN_MS - (now.getTime() - new Date(latest.lastSentAt).getTime())) / 1000,
        );
        throw new BadRequestException(`Please wait ${waitSec}s before requesting another code.`);
      }
    }

    // Invalidate any previous unconsumed verification codes for this email
    await this.otpModel.updateMany(
      { email: normalizedEmail, consumedAt: null },
      { $set: { consumedAt: now } },
    );

    const code = this.generateSixDigitOtp();
    const expiresAt = new Date(now.getTime() + EMAIL_OTP_TTL_MS);

    await this.otpModel.create({
      userId: user._id,
      email: normalizedEmail,
      codeHash: this.hashOtp(normalizedEmail, code),
      expiresAt,
      attempts: 0,
      consumedAt: null,
      lastSentAt: now,
    });

    const isProd = process.env['NODE_ENV'] === 'production';
    if (!isProd) {
      this.logger.log(`[EmailVerificationOTP] To: ${normalizedEmail} | Code: ${code}`);
    }

    return {
      expiresInSeconds: Math.floor(EMAIL_OTP_TTL_MS / 1000),
      ...(!isProd ? { devOtp: code } : {}),
    };
  }

  async register(dto: RegisterDto, correlationId: string): Promise<RegisterResult> {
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
      isEmailVerified: false,
    });

    // Automatically create corresponding user profile in user-service; rollback auth user on failure
    await this.ensureUserProfile({
      authUserId: created.id,
      fullName: created.name,
      email: created.email,
    }).catch(async (err) => {
      await this.userModel.deleteOne({ _id: created._id });
      this.logger.error('Failed to auto-create user profile during registration', err);
      throw new ServiceUnavailableException(
        'Unable to initialize user profile. Please try registering again.',
      );
    });

    const otpMeta = await this.issueEmailVerificationOtp(created, false);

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
      isEmailVerified: false,
      verificationRequired: true,
      expiresInSeconds: otpMeta.expiresInSeconds,
      ...(otpMeta.devOtp ? { devOtp: otpMeta.devOtp } : {}),
    };
  }

  async verifyEmailOtp(dto: VerifyEmailOtpDto): Promise<AuthTokensResult> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const user = await this.userModel.findOne({ email: normalizedEmail });
    if (!user) {
      throw new NotFoundException('Account not found for this email address');
    }

    if (user.isEmailVerified) {
      return this.issueSessionTokens(user);
    }

    const otpRecord = await this.otpModel
      .findOne({ email: normalizedEmail, consumedAt: null })
      .sort({ createdAt: -1 });

    if (!otpRecord) {
      throw new BadRequestException(
        'No active verification code found. Please request a new 6-digit code.',
      );
    }

    const now = new Date();
    if (otpRecord.expiresAt < now) {
      otpRecord.consumedAt = now;
      await otpRecord.save();
      throw new BadRequestException(
        'Verification code has expired. Please request a new 6-digit code.',
      );
    }

    if (otpRecord.attempts >= EMAIL_OTP_MAX_ATTEMPTS) {
      otpRecord.consumedAt = now;
      await otpRecord.save();
      throw new BadRequestException(
        'Too many failed verification attempts. Please request a new code.',
      );
    }

    const expectedHash = Buffer.from(otpRecord.codeHash, 'hex');
    const providedHash = Buffer.from(this.hashOtp(normalizedEmail, dto.code), 'hex');
    const matches =
      expectedHash.length === providedHash.length && timingSafeEqual(expectedHash, providedHash);

    if (!matches) {
      otpRecord.attempts += 1;
      if (otpRecord.attempts >= EMAIL_OTP_MAX_ATTEMPTS) {
        otpRecord.consumedAt = now;
        await otpRecord.save();
        throw new BadRequestException(
          'Too many failed verification attempts. Please request a new code.',
        );
      }
      await otpRecord.save();
      const remaining = EMAIL_OTP_MAX_ATTEMPTS - otpRecord.attempts;
      throw new BadRequestException(
        `Invalid verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
      );
    }

    otpRecord.consumedAt = now;
    await otpRecord.save();

    user.isEmailVerified = true;
    await user.save();

    return this.issueSessionTokens(user);
  }

  async resendEmailOtp(dto: ResendEmailOtpDto): Promise<{
    sent: boolean;
    expiresInSeconds: number;
    cooldownSeconds: number;
    devOtp?: string;
  }> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const user = await this.userModel.findOne({ email: normalizedEmail });
    if (!user) {
      throw new NotFoundException('Account not found for this email address');
    }
    if (user.isEmailVerified) {
      throw new BadRequestException('Email address is already verified. Please sign in.');
    }

    const otpMeta = await this.issueEmailVerificationOtp(user, true);
    return {
      sent: true,
      expiresInSeconds: otpMeta.expiresInSeconds,
      cooldownSeconds: Math.floor(EMAIL_OTP_COOLDOWN_MS / 1000),
      ...(otpMeta.devOtp ? { devOtp: otpMeta.devOtp } : {}),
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

    if (!user.isEmailVerified) {
      await this.issueEmailVerificationOtp(user, false).catch(() => {});
      throw new ForbiddenException('Please verify your email address before signing in.');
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

  private async ensureUserProfile(payload: {
    authUserId: string;
    fullName: string;
    email: string;
    phone?: string;
  }): Promise<void> {
    const res = await fetch(`${this.userServiceUrl}/api/v1/users/internal/profiles`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        [INTERNAL_SERVICE_HEADER]: this.internalSecret,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5_000),
    });
    if (!res.ok) {
      throw new Error(`user-service responded with ${res.status}`);
    }
  }

  async changePassword(userId: string, dto: ChangePasswordDto): Promise<{ changed: boolean }> {
    const user = await this.userModel.findById(userId);
    if (!user) {
      throw new NotFoundException('Account not found');
    }

    const validCurrent = await argon2.verify(user.passwordHash, dto.currentPassword);
    if (!validCurrent) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException('New password must be different from your current password');
    }

    user.passwordHash = await argon2.hash(dto.newPassword, { type: argon2.argon2id });
    await user.save();

    // Revoke active refresh sessions so other devices must re-authenticate
    await this.sessionModel.updateMany(
      { userId: user._id, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );

    return { changed: true };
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
        isEmailVerified: Boolean(user.isEmailVerified),
      },
    };
  }
}
