import * as ImagePicker from 'expo-image-picker';
import { useEffect, useRef, useState } from 'react';

import {
  createTryOnIdempotencyKey,
  createTryOnPreview,
  getTryOnPreview,
  uploadTryOnPhoto,
} from '@/services/productService';
import type { Product } from '@/types/product';
import { pollTryOnPreview } from './preview-polling';

function useTryOnPreview(onError: () => void) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isCreatingPreview, setIsCreatingPreview] = useState(false);
  const request = useRef<AbortController | null>(null);

  useEffect(() => () => {
    request.current?.abort();
    request.current = null;
  }, []);

  const startPreview = async (photoId: number, product: Product) => {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    const { signal } = controller;
    setIsCreatingPreview(true);
    setPreviewUrl(null);
    try {
      const created = await createTryOnPreview(
        photoId,
        product.product_id,
        product.product_version_id,
        createTryOnIdempotencyKey(),
      );
      // 创建请求本身不可取消；离开页面后到达的响应不能再启动轮询。
      if (signal.aborted) return;
      const url = await pollTryOnPreview(created, getTryOnPreview, signal);
      if (signal.aborted) return;
      if (url) setPreviewUrl(url);
      else onError();
    } catch {
      if (!signal.aborted) onError();
    } finally {
      if (!signal.aborted) {
        request.current = null;
        setIsCreatingPreview(false);
      }
    }
  };

  return { previewUrl, isCreatingPreview, startPreview, clearPreview: () => setPreviewUrl(null) };
}

type PhotoActions = {
  onPermissionDenied: () => void;
  onError: () => void;
};

export function useTryOnPhoto({ onPermissionDenied, onError }: PhotoActions) {
  const [uploaded, setUploaded] = useState<{ uri: string; id: number } | null>(null);
  const [uploadingUri, setUploadingUri] = useState<string | null>(null);
  const [isPickingPhoto, setIsPickingPhoto] = useState(false);
  const [showOriginal, setShowOriginal] = useState(false);
  const { previewUrl, isCreatingPreview, startPreview, clearPreview } = useTryOnPreview(onError);
  const picker = useRef<symbol | null>(null);

  useEffect(() => () => { picker.current = null; }, []);

  const pickPhoto = async () => {
    if (picker.current || isCreatingPreview) return;
    const request = Symbol();
    picker.current = request;
    setIsPickingPhoto(true);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (picker.current !== request) return;
      if (!permission.granted) {
        onPermissionDenied();
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.8,
      });
      if (picker.current !== request || result.canceled) return;
      const asset = result.assets[0];
      if (!asset?.uri) return;

      // 上传中只临时显示新照片，成功后再替换原图、ID 和预览，失败时自动回退。
      setIsPickingPhoto(false);
      setUploadingUri(asset.uri);
      setShowOriginal(false);
      const photo = await uploadTryOnPhoto(asset.uri, asset.fileName, asset.mimeType);
      if (picker.current !== request) return;
      setUploaded({ uri: asset.uri, id: photo.photo_id });
      clearPreview();
    } catch {
      if (picker.current === request) onError();
    } finally {
      if (picker.current === request) {
        picker.current = null;
        setIsPickingPhoto(false);
        setUploadingUri(null);
      }
    }
  };

  const originalPhoto = uploadingUri ?? uploaded?.uri ?? null;
  const isUploadingPhoto = uploadingUri !== null;
  const canDressUp = uploaded !== null && !isUploadingPhoto && !isCreatingPreview;

  const startTryOn = (product: Product) => {
    if (!canDressUp) return;
    setShowOriginal(false);
    void startPreview(uploaded.id, product);
  };

  return {
    photo: uploadingUri ?? previewUrl ?? originalPhoto,
    originalPhoto,
    showOriginal,
    toggleOriginal: () => setShowOriginal(value => !value),
    isPickingPhoto,
    isUploadingPhoto,
    isCreatingPreview,
    canDressUp,
    pickPhoto,
    startTryOn,
  };
}
