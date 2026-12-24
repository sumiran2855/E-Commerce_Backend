import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { createSuccessResponse } from '@dmarket/common';
import {
  CreateAddressDto,
  CreateProfileInternalDto,
  RequestDeletionDto,
  SetDefaultAddressDto,
  UpdateAddressDto,
  UpdateAvatarDto,
  UpdateProfileDto,
} from './dto/user.dto';
import { UserService } from './user.service';

@ApiTags('Users')
@Controller('api/v1/users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Post('internal/profiles')
  @ApiOperation({ summary: 'Internal: idempotently create user profile during registration' })
  async createProfileInternal(@Req() req: Request, @Body() dto: CreateProfileInternalDto) {
    this.userService.assertInternalSecret(req);
    const profile = await this.userService.ensureProfile(dto);
    return createSuccessResponse(profile, 'User profile ensured');
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get authenticated user profile' })
  async getMyProfile(@Req() req: Request) {
    const session = await this.userService.requireSession(req);
    const profile = await this.userService.getMyProfile(session);
    return createSuccessResponse(profile, 'Profile fetched');
  }

  @Patch('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update authenticated user personal information and preferences' })
  async updateMyProfile(@Req() req: Request, @Body() dto: UpdateProfileDto) {
    const session = await this.userService.requireSession(req);
    const updated = await this.userService.updateMyProfile(session, dto);
    return createSuccessResponse(updated, 'Profile updated successfully');
  }

  @Put('me/avatar')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Upload or update profile avatar image (max 2MB PNG/JPEG/WebP)' })
  async updateAvatar(@Req() req: Request, @Body() dto: UpdateAvatarDto) {
    const session = await this.userService.requireSession(req);
    const updated = await this.userService.updateAvatar(session, dto);
    return createSuccessResponse(updated, 'Profile photo updated');
  }

  @Delete('me/avatar')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Remove profile avatar image' })
  async removeAvatar(@Req() req: Request) {
    const session = await this.userService.requireSession(req);
    const updated = await this.userService.removeAvatar(session);
    return createSuccessResponse(updated, 'Profile photo removed');
  }

  @Get('me/addresses')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List saved shipping and billing addresses' })
  async listAddresses(@Req() req: Request) {
    const session = await this.userService.requireSession(req);
    const addresses = await this.userService.listAddresses(session);
    return createSuccessResponse(addresses, 'Addresses fetched');
  }

  @Post('me/addresses')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Add a new saved address' })
  async addAddress(@Req() req: Request, @Body() dto: CreateAddressDto) {
    const session = await this.userService.requireSession(req);
    const addresses = await this.userService.addAddress(session, dto);
    return createSuccessResponse(addresses, 'Address added successfully');
  }

  @Patch('me/addresses/:addressId')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update an existing saved address' })
  async updateAddress(
    @Req() req: Request,
    @Param('addressId') addressId: string,
    @Body() dto: UpdateAddressDto,
  ) {
    const session = await this.userService.requireSession(req);
    const addresses = await this.userService.updateAddress(session, addressId, dto);
    return createSuccessResponse(addresses, 'Address updated successfully');
  }

  @Patch('me/addresses/:addressId/default')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Set default shipping or billing address' })
  async setDefaultAddress(
    @Req() req: Request,
    @Param('addressId') addressId: string,
    @Body() dto: SetDefaultAddressDto,
  ) {
    const session = await this.userService.requireSession(req);
    const addresses = await this.userService.setDefaultAddress(
      session,
      addressId,
      dto?.type ?? 'both',
    );
    return createSuccessResponse(addresses, 'Default address updated');
  }

  @Delete('me/addresses/:addressId')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete a saved address' })
  async deleteAddress(@Req() req: Request, @Param('addressId') addressId: string) {
    const session = await this.userService.requireSession(req);
    const addresses = await this.userService.deleteAddress(session, addressId);
    return createSuccessResponse(addresses, 'Address deleted');
  }

  @Post('me/deletion-request')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Submit an account deletion request with confirmation' })
  async requestDeletion(@Req() req: Request, @Body() dto: RequestDeletionDto) {
    const session = await this.userService.requireSession(req);
    const result = await this.userService.requestAccountDeletion(session, dto);
    return createSuccessResponse(result, 'Account deletion request submitted');
  }
}
