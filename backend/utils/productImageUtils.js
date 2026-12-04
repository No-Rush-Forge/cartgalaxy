
import sharp from "sharp";
import { randomUUID } from "crypto";

const MAX_IMAGE_WIDTH = 1200;
const MAX_IMAGE_HEIGHT = 1200;

const ALLOWED_FORMATS = ["jpeg", "png", "webp"];

export const processProductImage = async (file) => {
  if (!file || !file.buffer) {
    throw new Error("Image file is missing.");
  }

  // Validate the actual image content.
  const metadata = await sharp(file.buffer).metadata();

  if (!ALLOWED_FORMATS.includes(metadata.format)) {
    throw new Error("Only JPG, PNG and WEBP images are allowed.");
  }

  if (!metadata.width || !metadata.height) {
    throw new Error("Invalid image dimensions.");
  }

  // Resize and convert the image to WebP.
  const optimizedBuffer = await sharp(file.buffer)
    .rotate()
    .resize({
      width: MAX_IMAGE_WIDTH,
      height: MAX_IMAGE_HEIGHT,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({
      quality: 80,
      effort: 4,
    })
    .toBuffer();

  return {
    buffer: optimizedBuffer,
    filename: `${randomUUID()}.webp`,
    mimeType: "image/webp",
    fileSize: optimizedBuffer.length,
    width: Math.min(metadata.width, MAX_IMAGE_WIDTH),
    height: Math.min(metadata.height, MAX_IMAGE_HEIGHT),
  };
};
