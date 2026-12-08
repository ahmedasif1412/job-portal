import multer from "multer";

// the file is kept in memory only, nothing is written to disk
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
}).single("resume");

export const uploadResume = (req, res, next) => {
  upload(req, res, (error) => {
    if (error) {
      if (error.code === "LIMIT_FILE_SIZE") {
        return res
          .status(400)
          .json({ message: "The file is too big. Maximum size is 5 MB" });
      }
      return res
        .status(400)
        .json({ message: "Upload failed. Please try again" });
    }
    next();
  });
};
