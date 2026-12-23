import { Directory, File, Paths } from 'expo-file-system';

const folder = () => new Directory(Paths.document, 'photos');

/** Copies a photo into the app's own storage and returns the address to remember. */
export async function keepPhoto(uri: string, name: string): Promise<string> {
  folder().create({ idempotent: true });
  const dest = new File(folder(), name);
  await new File(uri).copy(dest);
  return dest.uri;
}

/** iOS moves the app folder on every update, so only the file name can be trusted. */
export const photoUri = (saved: string) => new File(folder(), saved.split('/').pop()!).uri;

export function removePhoto(saved: string) {
  const f = new File(photoUri(saved));
  if (f.exists) f.delete();
}

export const asDataUrl = async (uri: string) => `data:image/jpeg;base64,${await new File(uri).base64()}`;
