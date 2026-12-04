import multer from "multer";

const allowedMimeTypes = ["image/jpeg", "image/png", "image/webp"];

const productImageUpload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: 2 * 1024 * 1024, // Maximum 2 MB per image
    files: 3, // Maximum 3 images per product upload
  },

  fileFilter: (req, file, cb) => {
    if (!allowedMimeTypes.includes(file.mimetype)) {
      return cb(new Error("Only JPG, PNG and WEBP images are allowed."));
    }

    cb(null, true);
  },
});

export default productImageUpload;
