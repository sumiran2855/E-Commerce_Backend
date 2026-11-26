import { Injectable, OnModuleInit } from '@nestjs/common';
import {
  exportSPKI,
  generateKeyPair,
  importPKCS8,
  importSPKI,
  SignJWT,
} from 'jose';
import { ROLE_PERMISSIONS, UserRole, verifyAccessJwt, type JwtUserClaims } from '@dmarket/auth';
import { loadAuthEnv } from '../../../config/auth.env';

@Injectable()
export class JwtKeyService implements OnModuleInit {
  private privateKey!: Awaited<ReturnType<typeof importPKCS8>>;
  private publicKeyPem!: string;
  private readonly env = loadAuthEnv();

  async onModuleInit(): Promise<void> {
    if (this.env.JWT_PRIVATE_KEY && this.env.JWT_PUBLIC_KEY) {
      this.privateKey = await importPKCS8(this.env.JWT_PRIVATE_KEY, 'RS256');
      await importSPKI(this.env.JWT_PUBLIC_KEY, 'RS256');
      this.publicKeyPem = this.env.JWT_PUBLIC_KEY;
      return;
    }

    if (this.env.NODE_ENV === 'production') {
      throw new Error('JWT_PRIVATE_KEY and JWT_PUBLIC_KEY are required in production');
    }

    const pair = await generateKeyPair('RS256');
    this.privateKey = pair.privateKey;
    this.publicKeyPem = await exportSPKI(pair.publicKey);
  }

  async signAccessToken(userId: string, email: string, role: UserRole): Promise<string> {
    const permissions = ROLE_PERMISSIONS[role] ?? [];
    return new SignJWT({
      email,
      role,
      permissions,
    })
      .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
      .setSubject(userId)
      .setIssuer(this.env.JWT_ISSUER)
      .setAudience(this.env.JWT_AUDIENCE)
      .setJti(crypto.randomUUID())
      .setIssuedAt()
      .setExpirationTime(this.env.ACCESS_TOKEN_TTL)
      .sign(this.privateKey);
  }

  async verifyToken(token: string): Promise<JwtUserClaims> {
    return verifyAccessJwt(token, {
      publicKeyPem: this.publicKeyPem,
      issuer: this.env.JWT_ISSUER,
      audience: this.env.JWT_AUDIENCE,
    });
  }

  getPublicKeyPem(): string {
    return this.publicKeyPem;
  }
}
