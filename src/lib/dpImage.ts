/**
 * Adaptively crops and compresses an uploaded image file into a crisp HD square JPEG
 * data URL (< 38,000 characters) so profile DPs render sharply in large circular headers
 * while staying inside Google Sheet single-cell limits.
 */
const MAX_DP_DATA_URL_CHARS = 38000;

function isLikelyImageFile(file: File): boolean {
  if (!file) return false;
  if (file.type && file.type.startsWith("image/")) return true;
  if (!file.type || file.type === "application/octet-stream") {
    if (!file.name) return true;
    return /\.(png|jpe?g|webp|gif|bmp|heic|heif|avif)$/i.test(file.name);
  }
  return false;
}

function loadFileToImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const tryFileReader = () => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Could not read selected image."));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Invalid or unsupported image format."));
        img.onload = () => resolve(img);
        img.src = String(reader.result || "");
      };
      reader.readAsDataURL(file);
    };

    if (typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
      try {
        const objectUrl = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
          URL.revokeObjectURL(objectUrl);
          resolve(img);
        };
        img.onerror = () => {
          URL.revokeObjectURL(objectUrl);
          tryFileReader();
        };
        img.src = objectUrl;
        return;
      } catch {
        tryFileReader();
        return;
      }
    }

    tryFileReader();
  });
}

export async function compressDpImageFile(file: File): Promise<string> {
  if (!isLikelyImageFile(file)) {
    throw new Error("Please select a valid image file (PNG, JPG, or WebP).");
  }

  const img = await loadFileToImage(file);
  const attempts: Array<{ size: number; quality: number }> = [
    { size: 240, quality: 0.82 },
    { size: 220, quality: 0.76 },
    { size: 180, quality: 0.70 },
    { size: 144, quality: 0.62 },
    { size: 112, quality: 0.56 },
  ];

  const srcWidth = Math.max(1, img.naturalWidth || img.width);
  const srcHeight = Math.max(1, img.naturalHeight || img.height);
  const minSide = Math.min(srcWidth, srcHeight);
  const sx = (srcWidth - minSide) / 2;
  const sy = (srcHeight - minSide) / 2;

  let best = "";
  for (const attempt of attempts) {
    const canvas = document.createElement("canvas");
    canvas.width = attempt.size;
    canvas.height = attempt.size;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Image canvas is unavailable in this browser.");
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
    const candidate = canvas.toDataURL("image/jpeg", attempt.quality).replace(/\s+/g, "");
    best = candidate;
    if (candidate.length <= MAX_DP_DATA_URL_CHARS) {
      return candidate;
    }
  }

  if (!best || !best.startsWith("data:image/")) {
    throw new Error("Could not process image. Please choose another photo.");
  }
  return best;
}
