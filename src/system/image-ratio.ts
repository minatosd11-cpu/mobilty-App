import { Image } from 'react-native';

/** Height divided by width. Uses callbacks because the browser version of getSize returns no promise. */
export const imageRatio = (uri: string) =>
  new Promise<number>((ok, fail) => Image.getSize(uri, (w, h) => ok(h / w), fail));
