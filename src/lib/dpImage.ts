/**
 * Adaptively crops and compresses an uploaded image file into a compact square JPEG
 * data URL (< 12,000 characters) so it renders crisply in circular avatars and fits
 * comfortably inside a single Google Sheet cell (50,000-character cell limit).
 */
const MAX_DP_DATA_URL_CHARS = 11800;

export async function compressDpImageFile(file: File): Promise<string> {
  if (!file || !file.type.startsWith("image/")) {
    throw new Error("Please select a valid image file (PNG, JPG, or WebP).");
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read selected image."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid or unsupported image file."));
      img.onload = () => {
        const attempts: Array<{ size: number; quality: number }> = [
          { size: 112, quality: 0.72 },
          { size: 112, quality: 0.58 },
          { size: 96, quality: 0.55 },
          { size: 84, quality: 0.48 },
        ];

        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;

        let best = "";
        for (const attempt of attempts) {
          const canvas = document.createElement("canvas");
          canvas.width = attempt.size;
          canvas.height = attempt.size;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            reject(new Error("Image canvas is unavailable in this browser."));
            return;
          }
          ctx.fillStyle = "#102338";
          ctx.fillRect(0, 0, attempt.size, attempt.size);
          ctx.drawImage(
            img,
            sx,
            sy,
            minSide,
            minSide,
            0,
            0,
            attempt.size,
            attempt.size
          );
          const candidate = canvas.toDataURL("image/jpeg", attempt.quality);
          best = candidate;
          if (candidate.length <= MAX_DP_DATA_URL_CHARS) {
            resolve(candidate);
            return;
          }
        }

        resolve(best);
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}
