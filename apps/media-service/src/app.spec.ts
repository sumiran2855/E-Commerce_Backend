import { BadRequestException } from '@nestjs/common';
import { MediaController } from './modules/media/media.controller';

describe('MediaController', () => {
  it('validates MIME type and generates randomized object key', () => {
    const controller = new MediaController();
    const res = controller.presign({ mimeType: 'image/webp', sizeBytes: 1024 });
    expect(res.data.objectKey).toMatch(/^uploads\//);
    expect(() => controller.presign({ mimeType: 'application/x-msdownload', sizeBytes: 100 })).toThrow(
      BadRequestException,
    );
  });
});
