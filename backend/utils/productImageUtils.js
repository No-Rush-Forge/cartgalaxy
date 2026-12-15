
import { randomUUID } from "crypto";
import { sanitizeAndModerateUpload } from "../services/imageModerationService.js";

const MAX_IMAGE_WIDTH = 1200;
const MAX_IMAGE_HEIGHT = 1200;

export const processProductImage = async (file, { userId = null, storeId = null } = {}) => {
  if (!file || !file.buffer) {
    const err = new Error("Image file is missing.");
    err.statusCode = 400;
    throw err;
  }

  const { sanitized, moderation } = await sanitizeAndModerateUpload(file.buffer, {
    uploadType: "product_image",
    userId,
    storeId,
    maxWidth: MAX_IMAGE_WIDTH,
    maxHeight: MAX_IMAGE_HEIGHT,
    toWebp: true,
  });

  return {
    buffer: sanitized.buffer,
    filename: `${randomUUID()}.webp`,
    mimeType: sanitized.mimeType,
    fileSize: sanitized.fileSize,
    width: sanitized.width,
    height: sanitized.height,
    moderation,
  };
};
