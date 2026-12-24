const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_RAW_FILE_BYTES = 8 * 1024 * 1024; // 8 MB raw file cap
const MAX_DATA_URL_LENGTH = 115_000; // Fits safely under 120 KB Firestore & API limit
const TARGET_SIZE_PX = 240;

export function isSafeAvatarUrl(url: string | undefined | null): boolean {
  if (!url || url.length > 120_000) return false;
  return (
    /^https:\/\/[^\s"'<>]{1,2040}$/.test(url) ||
    /^\/src\/assets\/images\/[a-zA-Z0-9._-]+$/.test(url) ||
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(url)
  );
}

/**
 * Validates a raster image file, center-crops it to a square 240x240px canvas,
 * and compresses it to a clean JPEG Data URL safe for Firestore and API storage.
 */
export async function processAvatarImageFile(file: File): Promise<string> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error('សូមជ្រើសរើសឯកសាររូបភាពប្រភេទ JPG, PNG ឬ WebP ប៉ុណ្ណោះ។');
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error('ទំហំរូបភាពធំពេក (អតិបរមា 8MB)។ សូមជ្រើសរើសរូបភាពតូចជាងនេះ។');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () =>
        reject(new Error('មិនអាចអានឯកសាររូបភាពនេះបានទេ។ សូមសាកល្បងរូបភាពផ្សេង។'));
      image.src = objectUrl;
    });

    const side = Math.min(img.naturalWidth, img.naturalHeight);
    if (side <= 0) {
      throw new Error('រូបភាពមិនត្រឹមត្រូវទេ។');
    }

    const sx = Math.floor((img.naturalWidth - side) / 2);
    const sy = Math.floor((img.naturalHeight - side) / 2);

    const canvas = document.createElement('canvas');
    canvas.width = TARGET_SIZE_PX;
    canvas.height = TARGET_SIZE_PX;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('កម្មវិធីរុករកមិនគាំទ្រការកែសម្រួលរូបភាពទេ។');
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, TARGET_SIZE_PX, TARGET_SIZE_PX);
    ctx.drawImage(img, sx, sy, side, side, 0, 0, TARGET_SIZE_PX, TARGET_SIZE_PX);

    let dataUrl = canvas.toDataURL('image/jpeg', 0.84);
    if (dataUrl.length > MAX_DATA_URL_LENGTH) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.65);
    }
    if (dataUrl.length > MAX_DATA_URL_LENGTH || !isSafeAvatarUrl(dataUrl)) {
      throw new Error('រូបភាពមានទំហំធំពេកបន្ទាប់ពីបង្រួម។ សូមជ្រើសរើសរូបភាពផ្សេង។');
    }

    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
