import { compressImage } from '@/services/photos';
import * as ImagePicker from 'expo-image-picker';

export async function pickFromCamera(): Promise<{ uri: string; width?: number; height?: number } | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) {
    return pickFromLibrary();
  }
  const result = await ImagePicker.launchCameraAsync({
    quality: 0.9,
    exif: false,
  });
  if (result.canceled || !result.assets[0]) return null;
  return compressImage(result.assets[0]);
}

export async function pickFromLibrary(): Promise<{ uri: string; width?: number; height?: number } | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) return null;
  const result = await ImagePicker.launchImageLibraryAsync({
    quality: 0.9,
    mediaTypes: ['images'],
  });
  if (result.canceled || !result.assets[0]) return null;
  return compressImage(result.assets[0]);
}
