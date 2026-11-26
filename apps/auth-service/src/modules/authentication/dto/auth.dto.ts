import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';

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
