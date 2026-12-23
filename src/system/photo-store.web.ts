// The browser has no app folder, so the photo is made smaller and kept inside the local database.
export async function keepPhoto(uri: string, _name: string): Promise<string> {
  const img = new Image();
  img.src = uri;
  await img.decode();
  const k = Math.min(1, 1200 / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * k);
  canvas.height = Math.round(img.height * k);
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.8);
}
export const photoUri = (saved: string) => saved;
export const removePhoto = (_saved: string) => {};
export const asDataUrl = async (uri: string) => uri;
