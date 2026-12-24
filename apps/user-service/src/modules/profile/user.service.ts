import { timingSafeEqual } from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Request } from 'express';
import { type Model, Types } from 'mongoose';
import { INTERNAL_SERVICE_HEADER } from '@dmarket/common';
import type {
  CreateAddressDto,
  CreateProfileInternalDto,
  RequestDeletionDto,
  UpdateAddressDto,
  UpdateAvatarDto,
  UpdateProfileDto,
} from './dto/user.dto';
import {
  UserProfile,
  type DeliveryAddress,
  type UserProfileDocument,
} from './schemas/user-profile.schema';

const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB
const DATA_URL_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/;

export interface AuthSessionClaims {
  userId: string;
  email: string;
  name?: string;
  role: string;
}

@Injectable()
export class UserService {
  private readonly authServiceUrl = process.env['AUTH_SERVICE_URL'] ?? 'http://localhost:4001';
  private readonly internalSecret = process.env['INTERNAL_SERVICE_SECRET'] ?? '';

  constructor(
    @InjectModel(UserProfile.name) private readonly profileModel: Model<UserProfileDocument>,
  ) {}

  async requireSession(req: Request): Promise<AuthSessionClaims> {
    const authHeader = req.headers.authorization;
    const cookieHeader = req.headers.cookie;

    if (!authHeader && !cookieHeader) {
      throw new UnauthorizedException('Authentication required');
    }

    try {
      const headers: Record<string, string> = {};
      if (authHeader) headers['authorization'] = authHeader;
      if (cookieHeader) headers['cookie'] = cookieHeader;

      const res = await fetch(`${this.authServiceUrl}/api/v1/auth/me`, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(5_000),
      });

      if (!res.ok) {
        throw new UnauthorizedException('Invalid or expired session');
      }

      const payload = (await res.json()) as {
        data?: { sub?: string; email?: string; name?: string; role?: string };
      };
      if (!payload.data?.sub || !payload.data?.email) {
        throw new UnauthorizedException('Invalid session claims');
      }

      return {
        userId: payload.data.sub,
        email: payload.data.email.trim().toLowerCase(),
        name: payload.data.name,
        role: String(payload.data.role ?? 'CUSTOMER').toUpperCase(),
      };
    } catch (err) {
      if (err instanceof UnauthorizedException) throw err;
      throw new UnauthorizedException('Unable to verify authentication session');
    }
  }

  assertInternalSecret(req: Request): void {
    const provided = String(req.headers[INTERNAL_SERVICE_HEADER] ?? '');
    if (!this.internalSecret || !provided) {
      throw new UnauthorizedException('Invalid internal service credentials');
    }
    const a = Buffer.from(this.internalSecret);
    const b = Buffer.from(provided);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new UnauthorizedException('Invalid internal service credentials');
    }
  }

  /**
   * Idempotently creates a user profile for an authUserId (prevents duplicate profiles).
   */
  async ensureProfile(dto: CreateProfileInternalDto) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const doc = await this.profileModel
      .findOneAndUpdate(
        { authUserId: dto.authUserId },
        {
          $setOnInsert: {
            authUserId: dto.authUserId,
            fullName: dto.fullName.trim(),
            email: normalizedEmail,
            phone: dto.phone?.trim() || undefined,
            preferences: {
              emailNotifications: true,
              smsNotifications: true,
              promoOffers: true,
            },
            addresses: [],
          },
        },
        { upsert: true, new: true },
      )
      .lean();

    return doc;
  }

  async getMyProfile(session: AuthSessionClaims) {
    let profile = await this.profileModel.findOne({ authUserId: session.userId }).lean();
    if (!profile) {
      // Backfill profile automatically for existing auth users created before auto-provisioning
      const fallbackName =
        session.name?.trim() || session.email.split('@')[0] || 'DMarket Customer';
      profile = await this.ensureProfile({
        authUserId: session.userId,
        fullName: fallbackName,
        email: session.email,
      });
    }
    return profile;
  }

  async updateMyProfile(session: AuthSessionClaims, dto: UpdateProfileDto) {
    await this.getMyProfile(session);
    const update: Record<string, unknown> = {};

    if (dto.fullName !== undefined) {
      update['fullName'] = dto.fullName.trim();
    }
    if (dto.phone !== undefined) {
      update['phone'] = dto.phone.trim() || undefined;
    }
    if (dto.dateOfBirth !== undefined) {
      const parsed = new Date(dto.dateOfBirth);
      if (Number.isNaN(parsed.getTime()) || parsed > new Date()) {
        throw new BadRequestException('Please provide a valid past date of birth');
      }
      update['dateOfBirth'] = parsed;
    }
    if (dto.gender !== undefined) {
      update['gender'] = dto.gender;
    }
    if (dto.preferences) {
      if (dto.preferences.emailNotifications !== undefined) {
        update['preferences.emailNotifications'] = dto.preferences.emailNotifications;
      }
      if (dto.preferences.smsNotifications !== undefined) {
        update['preferences.smsNotifications'] = dto.preferences.smsNotifications;
      }
      if (dto.preferences.promoOffers !== undefined) {
        update['preferences.promoOffers'] = dto.preferences.promoOffers;
      }
    }

    const updated = await this.profileModel
      .findOneAndUpdate({ authUserId: session.userId }, { $set: update }, { new: true })
      .lean();

    if (!updated) {
      throw new NotFoundException('User profile not found');
    }
    return updated;
  }

  private validateAvatarUrl(avatarUrl: string): string {
    const trimmed = avatarUrl.trim();
    const dataMatch = DATA_URL_IMAGE_RE.exec(trimmed);
    if (dataMatch) {
      const base64Body = dataMatch[2] ?? '';
      const decodedBytes = Math.floor((base64Body.length * 3) / 4);
      if (decodedBytes > MAX_AVATAR_BYTES) {
        throw new BadRequestException('Profile image must be 2 MB or smaller');
      }
      return trimmed;
    }

    if (trimmed.startsWith('https://')) {
      return trimmed;
    }

    throw new BadRequestException(
      'Profile image must be a valid PNG, JPEG, or WebP image (max 2 MB) or HTTPS URL',
    );
  }

  async updateAvatar(session: AuthSessionClaims, dto: UpdateAvatarDto) {
    await this.getMyProfile(session);
    const validUrl = this.validateAvatarUrl(dto.avatarUrl);
    const updated = await this.profileModel
      .findOneAndUpdate(
        { authUserId: session.userId },
        { $set: { avatarUrl: validUrl } },
        { new: true },
      )
      .lean();
    return updated;
  }

  async removeAvatar(session: AuthSessionClaims) {
    await this.getMyProfile(session);
    const updated = await this.profileModel
      .findOneAndUpdate(
        { authUserId: session.userId },
        { $unset: { avatarUrl: '' } },
        { new: true },
      )
      .lean();
    return updated;
  }

  async listAddresses(session: AuthSessionClaims) {
    const profile = await this.getMyProfile(session);
    return profile.addresses ?? [];
  }

  async addAddress(session: AuthSessionClaims, dto: CreateAddressDto) {
    await this.getMyProfile(session);
    const profile = await this.profileModel.findOne({ authUserId: session.userId });
    if (!profile) throw new NotFoundException('User profile not found');

    const isFirst = profile.addresses.length === 0;
    const defaultShipping = isFirst || Boolean(dto.isDefaultShipping);
    const defaultBilling = isFirst || Boolean(dto.isDefaultBilling);

    if (defaultShipping) {
      for (const addr of profile.addresses) {
        addr.isDefaultShipping = false;
        addr.isDefault = false;
      }
    }
    if (defaultBilling) {
      for (const addr of profile.addresses) {
        addr.isDefaultBilling = false;
      }
    }

    const nextAddress: DeliveryAddress = {
      _id: new Types.ObjectId(),
      label: dto.label?.trim() || 'Home',
      fullName: dto.fullName.trim(),
      phone: dto.phone.trim(),
      line1: dto.line1.trim(),
      line2: dto.line2?.trim() || undefined,
      city: dto.city.trim(),
      state: dto.state.trim(),
      pinCode: dto.pinCode.trim(),
      country: dto.country?.trim() || 'India',
      landmark: dto.landmark?.trim() || undefined,
      isDefaultShipping: defaultShipping,
      isDefaultBilling: defaultBilling,
      isDefault: defaultShipping,
    };

    profile.addresses.push(nextAddress);
    const saved = await profile.save();
    return saved.toObject().addresses;
  }

  async updateAddress(session: AuthSessionClaims, addressId: string, dto: UpdateAddressDto) {
    const profile = await this.profileModel.findOne({ authUserId: session.userId });
    if (!profile) throw new NotFoundException('User profile not found');

    const target = profile.addresses.find((a) => String(a._id) === addressId);
    if (!target) {
      throw new NotFoundException('Address not found');
    }

    if (dto.isDefaultShipping) {
      for (const addr of profile.addresses) {
        addr.isDefaultShipping = false;
        addr.isDefault = false;
      }
      target.isDefaultShipping = true;
      target.isDefault = true;
    } else if (dto.isDefaultShipping === false) {
      target.isDefaultShipping = false;
      target.isDefault = false;
    }

    if (dto.isDefaultBilling) {
      for (const addr of profile.addresses) {
        addr.isDefaultBilling = false;
      }
      target.isDefaultBilling = true;
    } else if (dto.isDefaultBilling === false) {
      target.isDefaultBilling = false;
    }

    if (dto.label !== undefined) target.label = dto.label.trim();
    if (dto.fullName !== undefined) target.fullName = dto.fullName.trim();
    if (dto.phone !== undefined) target.phone = dto.phone.trim();
    if (dto.line1 !== undefined) target.line1 = dto.line1.trim();
    if (dto.line2 !== undefined) target.line2 = dto.line2.trim() || undefined;
    if (dto.city !== undefined) target.city = dto.city.trim();
    if (dto.state !== undefined) target.state = dto.state.trim();
    if (dto.pinCode !== undefined) target.pinCode = dto.pinCode.trim();
    if (dto.country !== undefined) target.country = dto.country.trim();
    if (dto.landmark !== undefined) target.landmark = dto.landmark.trim() || undefined;

    const saved = await profile.save();
    return saved.toObject().addresses;
  }

  async setDefaultAddress(
    session: AuthSessionClaims,
    addressId: string,
    type: 'shipping' | 'billing' | 'both' = 'both',
  ) {
    const profile = await this.profileModel.findOne({ authUserId: session.userId });
    if (!profile) throw new NotFoundException('User profile not found');

    const exists = profile.addresses.some((a) => String(a._id) === addressId);
    if (!exists) {
      throw new NotFoundException('Address not found');
    }

    for (const addr of profile.addresses) {
      const match = String(addr._id) === addressId;
      if (type === 'shipping' || type === 'both') {
        addr.isDefaultShipping = match;
        addr.isDefault = match;
      }
      if (type === 'billing' || type === 'both') {
        addr.isDefaultBilling = match;
      }
    }

    const saved = await profile.save();
    return saved.toObject().addresses;
  }

  async deleteAddress(session: AuthSessionClaims, addressId: string) {
    const profile = await this.profileModel.findOne({ authUserId: session.userId });
    if (!profile) throw new NotFoundException('User profile not found');

    const index = profile.addresses.findIndex((a) => String(a._id) === addressId);
    if (index === -1) {
      throw new NotFoundException('Address not found');
    }

    const [removed] = profile.addresses.splice(index, 1);
    if (profile.addresses.length > 0 && removed) {
      if (removed.isDefaultShipping) {
        profile.addresses[0]!.isDefaultShipping = true;
        profile.addresses[0]!.isDefault = true;
      }
      if (removed.isDefaultBilling) {
        profile.addresses[0]!.isDefaultBilling = true;
      }
    }

    const saved = await profile.save();
    return saved.toObject().addresses;
  }

  async requestAccountDeletion(session: AuthSessionClaims, dto: RequestDeletionDto) {
    if (dto.confirmText.trim().toUpperCase() !== 'DELETE') {
      throw new BadRequestException('Please type DELETE to confirm your account deletion request');
    }

    await this.getMyProfile(session);
    const now = new Date();
    const updated = await this.profileModel
      .findOneAndUpdate(
        { authUserId: session.userId },
        {
          $set: {
            deletionRequestedAt: now,
            deletionReason: dto.reason?.trim() || 'User requested account deletion',
          },
        },
        { new: true },
      )
      .lean();

    return {
      requested: true,
      deletionRequestedAt: updated?.deletionRequestedAt ?? now,
    };
  }
}
