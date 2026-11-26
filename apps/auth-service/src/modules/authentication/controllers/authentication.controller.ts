import { randomBytes } from 'node:crypto';
import { Body, Controller, Get, HttpCode, Post, Req, Res, UnauthorizedException } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { CORRELATION_ID_HEADER, createSuccessResponse } from '@dmarket/common';
import { LoginDto, RefreshTokenDto, RegisterDto } from '../dto/auth.dto';
import { AuthenticationService } from '../services/authentication.service';
import { JwtKeyService } from '../services/jwt-key.service';

@ApiTags('Auth')
@Controller('api/v1/auth')
export class AuthenticationController {
  constructor(
    private readonly authService: AuthenticationService,
    private readonly jwtKeyService: JwtKeyService,
  ) {}

  @Post('register')
  @ApiOperation({ summary: 'Register a new customer identity' })
  async register(@Body() dto: RegisterDto, @Req() req: Request) {
    const correlationId = String(req.headers[CORRELATION_ID_HEADER] ?? crypto.randomUUID());
    const user = await this.authService.register(dto, correlationId);
    return createSuccessResponse(user, 'Registration successful');
  }

  @Post('login')
  @HttpCode(200)
  @ApiOperation({ summary: 'Authenticate user and issue RS256 JWT + HttpOnly refresh cookie' })
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.authService.login(dto);
    this.setSessionCookies(res, result.refreshToken);
    return createSuccessResponse(
      { accessToken: result.accessToken, user: result.user },
      'Login successful',
    );
  }

  @Post('refresh')
  @HttpCode(200)
  @ApiOperation({ summary: 'Rotate refresh token and issue a new access token' })
  async refresh(
    @Body() dto: RefreshTokenDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const rawRefresh =
      dto.refreshToken ?? (req.cookies?.['nc_refresh_token'] as string | undefined) ?? '';
    const result = await this.authService.refresh(rawRefresh);
    this.setSessionCookies(res, result.refreshToken);
    return createSuccessResponse(
      { accessToken: result.accessToken, user: result.user },
      'Token refreshed',
    );
  }

  @Post('logout')
  @HttpCode(200)
  @ApiOperation({ summary: 'Revoke refresh session and clear cookies' })
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const rawRefresh = req.cookies?.['nc_refresh_token'] as string | undefined;
    await this.authService.logout(rawRefresh);
    res.clearCookie('nc_refresh_token');
    res.clearCookie('nc_csrf_token');
    return createSuccessResponse({ loggedOut: true }, 'Logged out');
  }

  @Get('me')
  @ApiOperation({ summary: 'Validate Bearer token and return current claims' })
  async me(@Req() req: Request) {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing bearer token');
    }
    const claims = await this.jwtKeyService.verifyToken(authHeader.slice(7));
    return createSuccessResponse(claims);
  }

  @Get('public-key')
  @ApiOperation({ summary: 'Return active RS256 public key PEM for service verification' })
  publicKey() {
    return createSuccessResponse({ algorithm: 'RS256', publicKey: this.jwtKeyService.getPublicKeyPem() });
  }

  private setSessionCookies(res: Response, refreshToken: string): void {
    const isProd = process.env['NODE_ENV'] === 'production';
    res.cookie('nc_refresh_token', refreshToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      path: '/api/v1/auth',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.cookie('nc_csrf_token', randomBytes(24).toString('hex'), {
      httpOnly: false,
      secure: isProd,
      sameSite: 'lax',
      path: '/',
    });
  }
}
