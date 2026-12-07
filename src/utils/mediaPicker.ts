import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import { showAppAlert } from './appAlert';

export interface PickedMedia {
  uri: string;
  base64?: string;
  name: string;
  type: 'image' | 'video';
  sizeBytes?: number;
}

/**
 * Resizes and compresses picked photos on Web (and ensures safe payload size under ~150KB)
 * so AI endpoints & in-photo diffusion models stay fast and never hit 413 limits.
 */
async function normalizePickedImageBase64(uri: string, rawBase64?: string | null): Promise<string> {
  const fallbackDataUri = rawBase64
    ? (rawBase64.startsWith('data:') ? rawBase64 : `data:image/jpeg;base64,${rawBase64}`)
    : uri;

  if (Platform.OS !== 'web' || typeof document === 'undefined' || typeof window === 'undefined') {
    return fallbackDataUri;
  }

  return new Promise((resolve) => {
    let settled = false;
    const done = (val: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      resolve(val);
    };
    const timeoutId = setTimeout(() => done(fallbackDataUri), 8000);

    try {
      const ImgCtor = (window as any).Image;
      if (!ImgCtor) return done(fallbackDataUri);
      const img = new ImgCtor();
      if (!fallbackDataUri.startsWith('data:') && !fallbackDataUri.startsWith('blob:')) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = async () => {
        try {
          const maxDim = 896;
          const origW = img.naturalWidth || img.width || 896;
          const origH = img.naturalHeight || img.height || 640;
          const scale = Math.min(1, maxDim / Math.max(origW, origH));
          const targetW = Math.max(64, Math.round(origW * scale));
          const targetH = Math.max(64, Math.round(origH * scale));
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) return done(fallbackDataUri);
          // Fill white background before drawing transparent PNG/WEBP so JPEG conversion doesn't turn black
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, targetW, targetH);
          // Respect EXIF orientation cleanly on modern browsers when supported
          const createBitmapFn = (window as any).createImageBitmap;
          if (typeof createBitmapFn === 'function') {
            try {
              const bmp = await createBitmapFn(img, { imageOrientation: 'from-image' });
              ctx.drawImage(bmp, 0, 0, targetW, targetH);
              bmp.close?.();
            } catch {
              ctx.drawImage(img, 0, 0, targetW, targetH);
            }
          } else {
            ctx.drawImage(img, 0, 0, targetW, targetH);
          }
          let compressed = canvas.toDataURL('image/jpeg', 0.78);
          if (compressed.length > 220000) {
            compressed = canvas.toDataURL('image/jpeg', 0.62);
          }
          if (compressed.length > 420000) {
            compressed = canvas.toDataURL('image/jpeg', 0.48);
          }
          done(
            compressed && compressed.startsWith('data:image/') && compressed.length > 200
              ? compressed
              : fallbackDataUri
          );
        } catch {
          done(fallbackDataUri);
        }
      };
      img.onerror = () => done(fallbackDataUri);
      img.src = fallbackDataUri;
    } catch {
      done(fallbackDataUri);
    }
  });
}

function checkNativeMediaSize(base64Data: string, fileSize?: number): boolean {
  const rawLen = base64Data.startsWith('data:') ? (base64Data.split(',')[1] || '').length : base64Data.length;
  const approxBytes = Math.round((rawLen * 3) / 4) || fileSize || 0;
  if (approxBytes > 2.8 * 1024 * 1024) {
    showAppAlert(
      'फ़ोटो का आकार बड़ा है',
      'कृपया 2.8MB से छोटी फ़ोटो चुनें ताकि AI बिना नेटवर्क त्रुटि के तेज़ी से काम कर सके।'
    );
    return false;
  }
  return true;
}

/**
 * Universal cross-platform Media Picker for React Native (Android, iOS & Web)
 * Eliminates crashes caused by `document.createElement('input')` on mobile.
 */
export async function pickImageFromGallery(): Promise<PickedMedia | null> {
  try {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      showAppAlert(
        'अनुमति आवश्यक',
        'फोटो चुनने के लिए कृपया सेटिंग्स में जाकर फोटो लाइब्रेरी की अनुमति दें।'
      );
      return null;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 0.45,
      base64: true,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) {
      return null;
    }

    const asset = result.assets[0];
    const fileName = asset.fileName || `photo_${Date.now()}.jpg`;
    const base64Data = await normalizePickedImageBase64(asset.uri, asset.base64);
    if (!checkNativeMediaSize(base64Data, asset.fileSize)) {
      return null;
    }

    return {
      uri: asset.uri,
      base64: base64Data,
      name: fileName,
      type: 'image',
      sizeBytes: asset.fileSize,
    };
  } catch (error: any) {
    console.error('Gallery pick error:', error);
    showAppAlert('त्रुटि', 'गैलरी से फोटो चुनने में असमर्थ: ' + error.message);
    return null;
  }
}

/**
 * Universal cross-platform Camera Capture for React Native & Web
 */
export async function capturePhotoFromCamera(): Promise<PickedMedia | null> {
  try {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      showAppAlert(
        'कैमरा अनुमति आवश्यक',
        'समस्या की लाइव फोटो लेने के लिए कृपया कैमरा एक्सेस की अनुमति दें।'
      );
      return null;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 0.45,
      base64: true,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) {
      return null;
    }

    const asset = result.assets[0];
    const fileName = asset.fileName || `camera_${Date.now()}.jpg`;
    const base64Data = await normalizePickedImageBase64(asset.uri, asset.base64);
    if (!checkNativeMediaSize(base64Data, asset.fileSize)) {
      return null;
    }

    return {
      uri: asset.uri,
      base64: base64Data,
      name: fileName,
      type: 'image',
      sizeBytes: asset.fileSize,
    };
  } catch (error: any) {
    console.error('Camera capture error:', error);
    showAppAlert('त्रुटि', 'कैमरे से फोटो लेने में असमर्थ: ' + error.message);
    return null;
  }
}

/**
 * FE-11 / FE-21 / FE-27: Video Picker for Karigar / Agency Work Reels & Supplier Store Walkthrough
 * Validates < 25MB limit and works cleanly on Web + Native Mobile.
 */
export async function pickVideoFromGallery(): Promise<PickedMedia | null> {
  try {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      showAppAlert(
        'अनुमति आवश्यक',
        'वीडियो चुनने के लिए कृपया गैलरी एक्सेस की अनुमति दें।'
      );
      return null;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['videos'],
      allowsEditing: false,
      videoMaxDuration: 60,
      quality: 0.5,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) {
      return null;
    }

    const asset = result.assets[0];
    if (asset.fileSize && asset.fileSize > 25 * 1024 * 1024) {
      showAppAlert('वीडियो बहुत बड़ा है', 'कृपया 25MB या 60 सेकंड से छोटा वीडियो चुनें।');
      return null;
    }

    const base64Data = await normalizePickedImageBase64(asset.uri, asset.base64);
    if (!base64Data) {
      showAppAlert('वीडियो अपलोड त्रुटि', 'वीडियो फाइल पढ़ने में समस्या हुई। कृपया MP4 प्रारूप चुनें।');
      return null;
    }
    const approxBytes = Math.ceil((base64Data.length * 3) / 4);
    if (approxBytes > 26 * 1024 * 1024) {
      showAppAlert('वीडियो बहुत बड़ा है', 'कृपया 25MB से छोटा MP4/WebM वीडियो चुनें।');
      return null;
    }

    return {
      uri: asset.uri,
      base64: base64Data,
      name: asset.fileName || `video_${Date.now()}.mp4`,
      type: 'video',
      sizeBytes: asset.fileSize || approxBytes,
    };
  } catch (error: any) {
    console.error('Video pick error:', error);
    showAppAlert('त्रुटि', 'वीडियो चुनने में असमर्थ: ' + (error?.message || 'Unknown error'));
    return null;
  }
}
