import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
  createParamDecorator,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { importSPKI, jwtVerify } from 'jose';
import { INTERNAL_SERVICE_HEADER } from '@dmarket/common';

export enum UserRole {
  CUSTOMER = 'CUSTOMER',
  SELLER = 'SELLER',
  ADMIN = 'ADMIN',
  SUPER_ADMIN = 'SUPER_ADMIN',
}

export const PERMISSIONS = {
  PROFILE_READ: 'profile:read',
  PROFILE_UPDATE: 'profile:update',
  CART_MANAGE: 'cart:manage',
  ORDER_READ: 'order:read',
  WISHLIST_MANAGE: 'wishlist:manage',
  SELLER_PROFILE_READ: 'seller:profile:read',
  SELLER_PROFILE_UPDATE: 'seller:profile:update',
  PRODUCT_CREATE: 'product:create',
  PRODUCT_UPDATE: 'product:update',
  INVENTORY_MANAGE: 'inventory:manage',
  SELLER_ORDER_READ: 'seller-order:read',
  SELLER_ORDER_UPDATE: 'seller-order:update',
  SELLER_APPROVE: 'seller:approve',
  SELLER_REJECT: 'seller:reject',
  PRODUCT_APPROVE: 'product:approve',
  PRODUCT_REJECT: 'product:reject',
  ORDER_MANAGE: 'order:manage',
  CUSTOMER_MANAGE: 'customer:manage',
  PROMOTION_MANAGE: 'promotion:manage',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  [UserRole.CUSTOMER]: [
    PERMISSIONS.PROFILE_READ,
    PERMISSIONS.PROFILE_UPDATE,
    PERMISSIONS.CART_MANAGE,
    PERMISSIONS.ORDER_READ,
    PERMISSIONS.WISHLIST_MANAGE,
  ],
  [UserRole.SELLER]: [
    PERMISSIONS.SELLER_PROFILE_READ,
    PERMISSIONS.SELLER_PROFILE_UPDATE,
    PERMISSIONS.PRODUCT_CREATE,
    PERMISSIONS.PRODUCT_UPDATE,
    PERMISSIONS.INVENTORY_MANAGE,
    PERMISSIONS.SELLER_ORDER_READ,
    PERMISSIONS.SELLER_ORDER_UPDATE,
  ],
  [UserRole.ADMIN]: [
    PERMISSIONS.SELLER_APPROVE,
    PERMISSIONS.SELLER_REJECT,
    PERMISSIONS.PRODUCT_APPROVE,
    PERMISSIONS.PRODUCT_REJECT,
    PERMISSIONS.ORDER_MANAGE,
    PERMISSIONS.CUSTOMER_MANAGE,
    PERMISSIONS.PROMOTION_MANAGE,
  ],
  [UserRole.SUPER_ADMIN]: Object.values(PERMISSIONS),
};

export interface JwtUserClaims {
  sub: string;
  email: string;
  role: UserRole;
  permissions: Permission[];
  jti?: string;
}

export const ROLES_KEY = 'roles';
export const PERMISSIONS_KEY = 'permissions';

export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
export const RequirePermissions = (...permissions: Permission[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): JwtUserClaims | undefined => {
    const req = ctx.switchToHttp().getRequest<Request & { user?: JwtUserClaims }>();
    return req.user;
  },
);

export interface JwtVerifierConfig {
  publicKeyPem: string;
  issuer: string;
  audience: string;
}

export async function verifyAccessJwt(
  token: string,
  config: JwtVerifierConfig,
): Promise<JwtUserClaims> {
  const key = await importSPKI(config.publicKeyPem, 'RS256');
  const { payload } = await jwtVerify(token, key, {
    issuer: config.issuer,
    audience: config.audience,
  });

  if (typeof payload.sub !== 'string' || typeof payload['email'] !== 'string') {
    throw new UnauthorizedException('Invalid token claims');
  }

  return {
    sub: payload.sub,
    email: payload['email'],
    role: payload['role'] as UserRole,
    permissions: (payload['permissions'] as Permission[]) ?? [],
    jti: payload.jti,
  };
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const req = context.switchToHttp().getRequest<Request & { user?: JwtUserClaims }>();
    if (!req.user || !requiredRoles.includes(req.user.role)) {
      throw new ForbiddenException('Insufficient role');
    }
    return true;
  }
}

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Permission[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) {
      return true;
    }

    const req = context.switchToHttp().getRequest<Request & { user?: JwtUserClaims }>();
    const userPerms = req.user?.permissions ?? [];
    const hasAll = required.every((perm) => userPerms.includes(perm));
    if (!hasAll) {
      throw new ForbiddenException('Insufficient permissions');
    }
    return true;
  }
}

@Injectable()
export class InternalServiceGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const expected =
      process.env['INTERNAL_SERVICE_SECRET'] ?? 'dev-internal-service-secret-change-in-prod';
    const provided = req.headers[INTERNAL_SERVICE_HEADER];
    if (provided !== expected) {
      throw new UnauthorizedException('Invalid internal service credentials');
    }
    return true;
  }
}
