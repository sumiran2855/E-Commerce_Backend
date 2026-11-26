import { BadRequestException, Controller, Post, Body } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { createSuccessResponse } from '@dmarket/common';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

@ApiTags('Media')
@Controller('api/v1/media')
export class MediaController {
  @Post('presign')
  @ApiOperation({ summary: 'Generate private S3 upload URL after MIME and size validation' })
  presign(@Body() body: { mimeType?: string; sizeBytes?: number }) {
    if (!body.mimeType || !ALLOWED_MIME_TYPES.has(body.mimeType)) {
      throw new BadRequestException('Unsupported media MIME type');
    }
    if (!body.sizeBytes || body.sizeBytes > MAX_UPLOAD_BYTES) {
      throw new BadRequestException('File size exceeds 10MB limit');
    }
    const objectKey = `uploads/${crypto.randomUUID()}`;
    return createSuccessResponse({
      objectKey,
      uploadUrl: `https://s3.ap-south-1.amazonaws.com/dmarket-media-dev/${objectKey}?mockSigned=true`,
      expiresInSeconds: 300,
    });
  }
}
