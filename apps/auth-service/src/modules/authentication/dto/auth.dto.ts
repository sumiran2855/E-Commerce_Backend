import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, Matches, MinLength } from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'Aarav Sharma' })
  @IsString()
  @MinLength(2)
  name: string;

  @ApiProperty({ example: 'aarav@nextcommerce.in' })
  @IsEmail()
  email: string;

  @ApiProperty({ minLength: 8, example: 'StrongPass#123' })
  @IsString()
  @MinLength(8)
  password: string;
}

export class LoginDto {
  @ApiProperty({ example: 'aarav@nextcommerce.in' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'StrongPass#123' })
  @IsString()
  @MinLength(1)
  password: string;
}

export class RefreshTokenDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  refreshToken?: string;
}

export class VerifyEmailOtpDto {
  @ApiProperty({ example: 'aarav@nextcommerce.in' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: '482910', description: '6-digit email verification code' })
  @IsString()
  @Matches(/^\d{6}$/, { message: 'Verification code must be exactly 6 digits' })
  code: string;
}

export class ResendEmailOtpDto {
  @ApiProperty({ example: 'aarav@nextcommerce.in' })
  @IsEmail()
  email: string;
}

export class ChangePasswordDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  currentPassword: string;

  @ApiProperty({ minLength: 8 })
  @IsString()
  @MinLength(8)
  newPassword: string;
}
