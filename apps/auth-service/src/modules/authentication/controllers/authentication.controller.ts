import { randomBytes } from 'node:crypto';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { CORRELATION_ID_HEADER, createSuccessResponse } from '@dmarket/common';
import {
  ChangePasswordDto,
  LoginDto,
  RefreshTokenDto,
  RegisterDto,
  ResendEmailOtpDto,
  VerifyEmailOtpDto,
} from '../dto/auth.dto';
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
  @ApiOperation({ summary: 'Register a new customer identity and send 6-digit email OTP' })
  async register(@Body() dto: RegisterDto, @Req() req: Request) {
    const correlationId = String(req.headers[CORRELATION_ID_HEADER] ?? crypto.randomUUID());
    const user = await this.authService.register(dto, correlationId);
    return createSuccessResponse(
      user,
      'Registration successful. Please verify the 6-digit code sent to your email.',
    );
  }

  @Post('verify-email-otp')
  @HttpCode(200)
  @ApiOperation({ summary: 'Verify 6-digit email OTP and issue authenticated session' })
  async verifyEmailOtp(
    @Body() dto: VerifyEmailOtpDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.verifyEmailOtp(dto);
    this.setSessionCookies(res, result.refreshToken);
    return createSuccessResponse(
      { accessToken: result.accessToken, user: result.user },
      'Email verified successfully',
    );
  }

  @Post('resend-email-otp')
  @HttpCode(200)
  @ApiOperation({ summary: 'Resend a fresh 6-digit email verification code' })
  async resendEmailOtp(@Body() dto: ResendEmailOtpDto) {
    const result = await this.authService.resendEmailOtp(dto);
    return createSuccessResponse(result, 'Verification code sent to your email');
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

  @Post('change-password')
  @HttpCode(200)
  @ApiOperation({ summary: 'Change password for authenticated user' })
  async changePassword(@Req() req: Request, @Body() dto: ChangePasswordDto) {
    const header = req.headers.authorization ?? '';
    if (!header.startsWith('Bearer ')) {
      throw new UnauthorizedException('Bearer token required');
    }
    const claims = await this.jwtKeyService.verifyToken(header.slice(7));
    const result = await this.authService.changePassword(claims.sub, dto);
    return createSuccessResponse(result, 'Password updated successfully.');
  }

  @Get('me')
  @ApiOperation({ summary: 'Validate Bearer token and return current claims' })
  async me(@Req() req: Request) {
    const header = req.headers.authorization ?? '';
    if (!header.startsWith('Bearer ')) {
      throw new UnauthorizedException('Bearer token required');
    }
    const claims = await this.jwtKeyService.verifyToken(header.slice(7));
    return createSuccessResponse(claims, 'Session valid');
  }

  private setSessionCookies(res: Response, refreshToken: string): void {
    const isProd = process.env['NODE_ENV'] === 'production';
    res.cookie('nc_refresh_token', refreshToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      path: '/',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.cookie('nc_csrf_token', randomBytes(24).toString('base64url'), {
      httpOnly: false,
      secure: isProd,
      sameSite: 'lax',
      path: '/',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
  }
}
