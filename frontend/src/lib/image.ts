/** Downscale to a JPEG data URL small enough for localStorage */
export async function shrinkImage(file: File, max = 560, quality = 0.72): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Faqat rasm yuklash mumkin');
  if (file.size > 15 * 1024 * 1024) throw new Error('Rasm hajmi 15 MB dan oshmasin');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error("Rasmni o'qib bo'lmadi"));
      i.src = url;
    });
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k);
    c.height = Math.round(img.height * k);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', quality);
  } finally {
    URL.revokeObjectURL(url);
  }
}
