import { ContentPressable } from '@/components/content-surface';
import { DarkButton } from '@/components/dark-button';
import { GlassBackToolbar } from '@/components/glass-back-toolbar';
import { GlassScreen } from '@/components/glass-surface';
import { Palette, SCREEN_BACKGROUND } from '@/constants/colors';
import { DIMMED_OPACITY } from '@/constants/interaction';
import { Typography } from '@/constants/typography';
import {
  createTryOnIdempotencyKey,
  createTryOnPreview,
  getTryOnCategories,
  getTryOnPreview,
  getTryOnProducts,
  TRY_ON_PAGE_SIZE,
  uploadTryOnPhoto,
} from '@/services/productService';
import type { Product, ProductCategory } from '@/types/product';

import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StatusBar, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function TryOnScreen() {
  const { width, fontScale } = useWindowDimensions();
  const [photo, setPhoto] = useState<string | null>(null);
  const [originalPhoto, setOriginalPhoto] = useState<string | null>(null);
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadedCount, setLoadedCount] = useState(0);
  const [requestError, setRequestError] = useState<string | null>(null);
  const requestInFlight = useRef(false);
  const loadedCountRef = useRef(0);
  const totalRef = useRef<number | null>(null);
  const [selectedProductId, setSelectedProductId] = useState<number | null>(null);
  const [size, setSize] = useState('S');
  const [flipped, setFlipped] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [isPickingPhoto, setIsPickingPhoto] = useState(false);
  const [isCreatingPreview, setIsCreatingPreview] = useState(false);
  const [previewStatus, setPreviewStatus] = useState<string | null>(null);
  const pollingRef = useRef(false);
  const [showOriginal, setShowOriginal] = useState(false);
  const gap = 12;
  const useSingleColumn = fontScale >= 1.5 || width < 340;
  const cardWidth = useSingleColumn ? Math.min(width - 32, 560) : (Math.min(width - 32, 560) - gap) / 2;

  useEffect(() => {
    let active = true;
    getTryOnCategories()
      .then(response => {
        if (!active) return;
        const enabled = response.items.filter(item => item.is_enabled).sort((a, b) => a.sort_order - b.sort_order);
        setCategories(enabled);
        setCategoryId(null);
      })
      .catch(error => { if (active) setRequestError(error instanceof Error ? error.message : '分类加载失败'); });
    return () => { active = false; };
  }, []);

  const loadPage = useCallback(async (pageToLoad: number, replace: boolean) => {
    if (requestInFlight.current) return;
    if (!replace && totalRef.current !== null && loadedCountRef.current >= totalRef.current) return;

    requestInFlight.current = true;
    if (replace) setLoading(true);
    else setLoadingMore(true);
    setRequestError(null);
    try {
      const response = await getTryOnProducts(pageToLoad, TRY_ON_PAGE_SIZE);
      setProducts(current => replace ? response.items : [...current, ...response.items]);
      setPage(response.page);
      setTotal(response.total);
      totalRef.current = response.total;

      const nextLoadedCount = response.items.length === 0
        ? response.total
        : replace
          ? response.items.length
          : loadedCountRef.current + response.items.length;
      loadedCountRef.current = nextLoadedCount;
      setLoadedCount(nextLoadedCount);
    } catch (error) {
      setRequestError(error instanceof Error ? error.message : '商品加载失败');
    } finally {
      requestInFlight.current = false;
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => { void loadPage(1, true); }, 0);
    return () => clearTimeout(timer);
  }, [loadPage]);

  const visibleProducts = useMemo(() => {
    const tryOnProducts = products.filter(product => product.generation_modes?.includes('try_on'));
    return categoryId === null ? tryOnProducts : tryOnProducts.filter(product => product.category_id === categoryId);
  }, [products, categoryId]);
  const hasMore = total === null || loadedCount < total;

  const loadMore = () => {
    if (!loading && !loadingMore && hasMore) void loadPage(page + 1, false);
  };

  const selectCategory = (nextCategoryId: number | null) => {
    setCategoryId(nextCategoryId);
    setSelectedProductId(null);
  };

  const pickPhoto = async () => {
    if (!selectedProductId) {
      Alert.alert('请先选择商品', '选择一件商品后，再上传照片开始换装。');
      return;
    }
    if (isPickingPhoto) return;
    setIsPickingPhoto(true);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('需要访问权限', '请允许访问照片图库后上传试装照片。');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.8,
      });
      if (!result.canceled) {
        const asset = result.assets[0];
        if (asset?.uri) {
          setPhoto(asset.uri);
          setOriginalPhoto(asset.uri);
          setPreviewStatus(null);
          void runTryOn(asset.uri, asset.fileName, asset.mimeType);
        }
      }
    } catch {
      Alert.alert('无法打开照片', '请稍后重试。');
    } finally {
      setIsPickingPhoto(false);
    }
  };

  const runTryOn = async (uri: string, filename?: string | null, mimeType?: string | null) => {
    if (!selectedProduct || isCreatingPreview) return;
    setIsCreatingPreview(true);
    setPreviewStatus('正在上传照片…');
    try {
      const uploadedPhoto = await uploadTryOnPhoto(uri, filename, mimeType);
      setPreviewStatus('正在生成试穿效果…');
      const created = await createTryOnPreview(
        uploadedPhoto.photo_id,
        selectedProduct.product_id,
        selectedProduct.product_version_id,
        createTryOnIdempotencyKey()
      );
      const previewId = created.preview_id;
      pollingRef.current = true;
      let preview = created;
      for (let attempt = 0; attempt < 60 && pollingRef.current; attempt += 1) {
        if (preview.status === 'succeeded' && preview.preview_url) {
          setPhoto(preview.preview_url);
          setPreviewStatus(null);
          return;
        }
        if (preview.status === 'failed') {
          throw new Error(preview.error_code ? `换装失败：${preview.error_code}` : '换装失败，请重试。');
        }
        setPreviewStatus(preview.status === 'queued' ? '正在排队生成…' : '正在生成试穿效果…');
        await new Promise(resolve => setTimeout(resolve, 2000));
        if (!pollingRef.current) return;
        preview = await getTryOnPreview(previewId);
      }
      if (pollingRef.current) setPreviewStatus('生成时间较长，请稍后重试。');
    } catch (error) {
      const message = error instanceof Error ? error.message : '换装失败，请稍后重试。';
      setPreviewStatus(null);
      Alert.alert('换装未完成', message);
    } finally {
      pollingRef.current = false;
      setIsCreatingPreview(false);
    }
  };

  const selectedProduct = products.find(item => item.product_id === selectedProductId);

  return (
    <GlassScreen>
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.fill}>
        <StatusBar barStyle="dark-content" />
        <View style={styles.header}>
          <GlassBackToolbar title="打扮" onBack={() => router.back()} />
          <ContentPressable
            accessibilityLabel="还原搭配"
            onPress={() => {
              setSelectedProductId(null);
              setSize('S');
              setFlipped(false);
              setZoomed(false);
            }}
            surfaceStyle={styles.resetButton}
          >
            <Ionicons name="refresh-outline" size={22} color={Palette.subtleForeground} accessible={false} />
          </ContentPressable>
        </View>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} onScroll={({ nativeEvent }) => {
          const { layoutMeasurement, contentOffset, contentSize } = nativeEvent;
          if (layoutMeasurement.height + contentOffset.y >= contentSize.height - 240) loadMore();
        }} scrollEventThrottle={250}>
          <View style={styles.modelCard}>
            <View style={[styles.modelCanvas, { height: Math.min(width * 1.05, 440) }]}>
              {photo ? (
                <Image source={{ uri: showOriginal && originalPhoto ? originalPhoto : photo }} resizeMode="contain" style={[styles.modelImage, flipped && styles.flipped, zoomed && styles.zoomed]} />
              ) : (
                <Image source={{ uri: 'https://lh3.googleusercontent.com/aida-public/AB6AXuC3CSqh-z98QFINpSJO5D1ZzABS4Ovb6u0ONA99jIKJ4Puw2KD2rtkW4GsPoizy8m_HlIvFzGnT614nIBXbaiIYxDU7TGwWDHOs2DtEufbIuNMVyvZpwBV8jRPbMTyJvcitnRndDbOjwvc_InEqrzlpraTArITDkjGWikgbQBkiIeNF2lsJYAsf5yMwP1BqhK6iid0aSQKJJNZW_c2aHePK9TjpHqIyCZpBkUIlhEev' }} resizeMode="contain" style={[styles.modelImage, flipped && styles.flipped, zoomed && styles.zoomed]} />
              )}
              <View style={styles.readyBadge}><View style={styles.readyDot} /><Text dynamicTypeRamp="caption1" style={styles.readyText}>{previewStatus ?? (originalPhoto ? '试穿预览' : '示例模特')}</Text></View>
              <View style={styles.canvasControls}>
                <RoundControl label="对比原图" icon="git-compare-outline" onPress={() => setShowOriginal(value => !value)} />
                <RoundControl label="翻转视角" icon="sync-outline" onPress={() => setFlipped(value => !value)} />
                <RoundControl label="放大预览" icon="search-outline" onPress={() => setZoomed(value => !value)} />
              </View>
            </View>
            <View style={styles.bodyInfo}>
              <View style={styles.bodyIcon}><Ionicons name="body-outline" size={17} color={Palette.subtleForeground} /></View>
              <View style={styles.bodyCopy}><Text dynamicTypeRamp="footnote" style={styles.bodyTitle}>{selectedProduct ? `已选择：${selectedProduct.name}` : '先选择单品，再上传照片'}</Text></View>
              <DarkButton label={isPickingPhoto ? '正在打开…' : isCreatingPreview ? '生成中…' : originalPhoto ? '更换照片' : '上传照片'} disabled={isPickingPhoto || isCreatingPreview || !selectedProduct} onPress={pickPhoto} />
            </View>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryList}>
            <Pill label="全部" active={categoryId === null} onPress={() => selectCategory(null)} />
            {categories.map(item => <Pill key={item.category_id} label={item.name} active={categoryId === item.category_id} onPress={() => selectCategory(item.category_id)} />)}
          </ScrollView>

          <View style={styles.sizePanel}>
            <View style={styles.sizeTitle}><Ionicons name="color-palette-outline" size={16} color={Palette.mutedForeground} /><Text dynamicTypeRamp="footnote" style={styles.sizeCaption}>搭配尺码</Text></View>
            <View style={styles.sizes}>{['XS', 'S', 'M', 'L'].map(value => <Pressable key={value} onPress={() => setSize(value)} accessibilityRole="button" accessibilityLabel={`尺码 ${value}`} accessibilityState={{ selected: size === value }} style={({ pressed }) => [styles.sizeButton, size === value && styles.sizeButtonSelected, pressed && styles.pressed]}><Text dynamicTypeRamp="footnote" style={[styles.sizeText, size === value && styles.sizeTextSelected]}>{value}</Text></Pressable>)}</View>
          </View>

          <View style={styles.catalogHeading}><Text accessibilityRole="header" dynamicTypeRamp="headline" style={styles.catalogTitle}>单品试穿库</Text><Text dynamicTypeRamp="footnote" style={styles.catalogNote}>选择单品预览搭配</Text></View>
          <View style={styles.grid}>
            {visibleProducts.map(item => {
              const selected = selectedProductId === item.product_id;
              return <View key={item.product_id} style={[styles.garmentCard, { width: cardWidth }]}>
              {item.cover?.image_url ? <Image source={{ uri: item.cover.image_url }} resizeMode="contain" style={styles.garmentImage} /> : <View style={styles.garmentImage} />}
                <Text dynamicTypeRamp="footnote" style={styles.garmentName}>{item.name}</Text>
              <Text dynamicTypeRamp="footnote" style={styles.garmentDetail}>{item.currency === 'CNY' ? '人民币' : item.currency} · 商品试穿</Text>
              <View style={styles.garmentBottom}><Text dynamicTypeRamp="caption1" style={styles.price}>{formatPrice(item.price_minor, item.currency)}</Text><Pressable onPress={() => { pollingRef.current = false; setSelectedProductId(item.product_id); setPreviewStatus(null); setShowOriginal(false); if (originalPhoto) setPhoto(originalPhoto); }} accessibilityRole="button" accessibilityState={{ selected }} accessibilityLabel={`${selected ? '已选择' : '选择'}${item.name}`} style={({ pressed }) => [styles.tryButton, selected && styles.tryButtonActive, pressed && styles.pressed]}><Text dynamicTypeRamp="footnote" style={[styles.tryButtonText, selected && styles.tryButtonTextActive]}>{selected ? '已选择' : '选择'}</Text></Pressable></View>
            </View>})}
          </View>
          {loading && <ActivityIndicator color={Palette.primary} />}
          {requestError && <View style={styles.listMessage}><Text dynamicTypeRamp="footnote" style={styles.listMessageText}>{requestError}</Text><Pressable onPress={() => void loadPage(products.length ? page + 1 : 1, products.length === 0)}><Text dynamicTypeRamp="footnote" style={styles.retryText}>重试</Text></Pressable></View>}
          {!loading && !requestError && visibleProducts.length === 0 && <Text dynamicTypeRamp="footnote" style={styles.listMessageText}>暂无商品</Text>}
          {loadingMore && <View style={styles.listMessage}><ActivityIndicator color={Palette.primary} /><Text dynamicTypeRamp="footnote" style={styles.listMessageText}>正在加载更多…</Text></View>}
          {!loading && !loadingMore && !hasMore && products.length > 0 && <Text dynamicTypeRamp="footnote" style={styles.listMessageText}>没有更多商品了</Text>}
        </ScrollView>
      </SafeAreaView>
    </GlassScreen>
  );
}

function RoundControl({ label, icon, onPress }: { label: string; icon: React.ComponentProps<typeof Ionicons>['name']; onPress: () => void }) {
  return <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.roundControl, pressed && styles.pressed]}><Ionicons name={icon} size={18} color={Palette.foreground} accessible={false} /></Pressable>;
}

function Pill({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: active }} style={({ pressed }) => [styles.pill, active && styles.pillActive, pressed && styles.pressed]}><Text dynamicTypeRamp="footnote" style={[styles.pillText, active && styles.pillTextActive]}>{label}</Text></Pressable>;
}

function formatPrice(priceMinor: number, currency: string) {
  const amount = (priceMinor / 100).toFixed(2).replace(/\.00$/, '');
  const symbol = currency === 'CNY' ? '¥' : `${currency} `;
  return `${symbol}${amount}`;
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: SCREEN_BACKGROUND },
  header: { minHeight: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, gap: 8 },
  resetButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  content: { width: '100%', maxWidth: 592, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 32, gap: 14 },
  modelCard: { overflow: 'hidden', borderWidth: 1, borderColor: Palette.border, borderRadius: 22, backgroundColor: Palette.surface },
  modelCanvas: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: Palette.fill },
  modelImage: { width: '100%', height: '100%' },
  flipped: { transform: [{ scaleX: -1 }] },
  zoomed: { transform: [{ scale: 1.18 }] },
  readyBadge: { position: 'absolute', top: 12, left: 12, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 11, paddingVertical: 8, borderRadius: 18, borderWidth: 1, borderColor: Palette.border, backgroundColor: 'rgba(255,255,255,0.94)' },
  readyDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: Palette.success },
  readyText: { ...Typography.caption1Emphasized, color: Palette.foreground },
  canvasControls: { position: 'absolute', top: 12, right: 12, gap: 8 },
  roundControl: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Palette.border, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.95)' },
  pressed: { opacity: DIMMED_OPACITY },
  bodyInfo: { minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14 },
  bodyIcon: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center', borderRadius: 15, backgroundColor: Palette.muted },
  bodyCopy: { flex: 1, gap: 2 },
  bodyTitle: { ...Typography.footnoteEmphasized, color: Palette.foreground },
  categoryList: { gap: 8, paddingVertical: 2 },
  pill: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 15, borderWidth: 1, borderColor: Palette.border, borderRadius: 22, backgroundColor: Palette.surface },
  pillActive: { borderColor: Palette.primary, backgroundColor: Palette.primary },
  pillText: { ...Typography.footnoteEmphasized, color: Palette.subtleForeground },
  pillTextActive: { color: Palette.primaryForeground },
  sizePanel: { minHeight: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: Palette.border, borderRadius: 16, backgroundColor: Palette.surface },
  sizeTitle: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sizeCaption: { ...Typography.footnote, color: Palette.mutedForeground },
  sizes: { flexDirection: 'row', gap: 6 },
  sizeButton: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: Palette.muted },
  sizeButtonSelected: { backgroundColor: Palette.primary },
  sizeText: { ...Typography.footnote, color: Palette.foreground },
  sizeTextSelected: { ...Typography.footnoteEmphasized, color: Palette.primaryForeground },
  catalogHeading: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 2 },
  catalogTitle: { ...Typography.headline, color: Palette.foreground },
  catalogNote: { ...Typography.footnote, color: Palette.mutedForeground },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  listMessage: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  listMessageText: { ...Typography.footnote, color: Palette.mutedForeground, textAlign: 'center' },
  retryText: { ...Typography.footnoteEmphasized, color: Palette.primary },
  garmentCard: { overflow: 'hidden', padding: 10, borderWidth: 1, borderColor: Palette.border, borderRadius: 16, backgroundColor: Palette.surface },
  garmentImage: { width: '100%', height: 150, borderRadius: 11, backgroundColor: Palette.muted },
  garmentName: { ...Typography.footnoteEmphasized, color: Palette.foreground, marginTop: 9 },
  garmentDetail: { ...Typography.footnote, color: Palette.mutedForeground, marginTop: 3 },
  garmentBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 5, marginTop: 9 },
  price: { ...Typography.caption1Emphasized, color: Palette.foreground },
  tryButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 12, backgroundColor: Palette.muted },
  tryButtonActive: { backgroundColor: Palette.primary },
  tryButtonText: { ...Typography.footnoteEmphasized, color: Palette.foreground },
  tryButtonTextActive: { color: Palette.primaryForeground },
});
