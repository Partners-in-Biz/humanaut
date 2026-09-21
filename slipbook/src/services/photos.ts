import * as ImageManipulator from 'expo-image-manipulator';

const MAX_EDGE = 1600;

export async function compressImage(asset: {
  uri: string;
  width?: number;
  height?: number;
}): Promise<{ uri: string; width?: number; height?: number; fileSize?: number }> {
  const width = asset.width ?? MAX_EDGE;
  const height = asset.height ?? MAX_EDGE;
  const longEdge = Math.max(width, height);
  const actions =
    longEdge > MAX_EDGE
      ? [
          {
            resize:
              width >= height
                ? { width: MAX_EDGE }
                : { height: MAX_EDGE },
          },
        ]
      : [];
  const result = await ImageManipulator.manipulateAsync(asset.uri, actions, {
    compress: 0.8,
    format: ImageManipulator.SaveFormat.JPEG,
  });
  return {
    uri: result.uri,
    width: result.width,
    height: result.height,
  };
}
