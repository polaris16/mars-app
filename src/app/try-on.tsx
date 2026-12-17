import { BottomSheet, BottomSheetScrollView } from '@/components/bottom-sheet';
import { ContentPressable } from '@/components/content-surface';
import { DarkButton } from '@/components/dark-button';
import { GlassBackToolbar } from '@/components/glass-back-toolbar';
import { GlassScreen, GlassToolbar } from '@/components/glass-surface';
import { DIMMED_OPACITY, DISABLED_OPACITY } from '@/constants/interaction';
import { Typography } from '@/constants/typography';
import { createStyles, usePalette } from '@/hooks/use-theme';
import {
  createTryOnIdempotencyKey,
  createTryOnPreview,
  getTryOnCategories,
  getTryOnPreview,
  getTryOnProducts,
  TRY_ON_PAGE_SIZE,
  uploadTryOnPhoto
} from '@/services/productService';
import type { Product, ProductCategory } from '@/types/product';

import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

/** 底部玻璃胶囊距屏幕侧边的距离。 */
const FOOTER_SIDE_MARGIN = 20;
/** 共享 BottomSheet 内容区的左右内边距。 */
const SHEET_PADDING = 20;

export default function TryOnScreen() {
  const styles = useStyles();
  const palette = usePalette();
  const { width, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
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
  const [flipped, setFlipped] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [isPickingPhoto, setIsPickingPhoto] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  // 照片上传成功后服务端返回的 ID；为 null 时不能打扮。
  const [uploadedPhotoId, setUploadedPhotoId] = useState<number | null>(null);
  const [isCreatingPreview, setIsCreatingPreview] = useState(false);
  const [previewStatus, setPreviewStatus] = useState<string | null>(null);
  const pollingRef = useRef(false);
  const [showOriginal, setShowOriginal] = useState(false);
  const [garmentSheetVisible, setGarmentSheetVisible] = useState(false);
  const [cartProductIds, setCartProductIds] = useState<number[]>([]);
  const gap = 12;
  const useSingleColumn = fontScale >= 1.5 || width < 340;
  // 服装列表在弹窗内：弹窗最宽 540，左右各留 SHEET_PADDING 内边距。
  const sheetContentWidth = Math.min(width, 540) - SHEET_PADDING * 2;
  const cardWidth = useSingleColumn ? sheetContentWidth : (sheetContentWidth - gap) / 2;
  // 服装多为竖向，图片区取 4:5；单列时卡片很宽，限制高度避免一张图占满一屏。
  const garmentImageHeight = Math.min(cardWidth * 1.25, 240);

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
    if (isPickingPhoto || isUploadingPhoto || isCreatingPreview) return;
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
        if (asset?.uri) void uploadPhoto(asset.uri, asset.fileName, asset.mimeType);
      }
    } catch {
      Alert.alert('无法打开照片', '请稍后重试。');
    } finally {
      setIsPickingPhoto(false);
    }
  };

  const uploadPhoto = async (uri: string, filename?: string | null, mimeType?: string | null) => {
      // 上传失败时回到上一张已上传成功的照片，避免画面与可用的 photo_id 不一致。
    const previous = { photo, originalPhoto, uploadedPhotoId };
    setIsUploadingPhoto(true);
    setUploadedPhotoId(null);
    setPhoto(uri);
    setOriginalPhoto(uri);
    setShowOriginal(false);
    // 上传进度只在底部按钮上显示「上传中…」；这里清掉上一次生成留下的状态文字。
    setPreviewStatus(null);
    try {
      const uploadedPhoto = await uploadTryOnPhoto(uri, filename, mimeType);
      setUploadedPhotoId(uploadedPhoto.photo_id);
    } catch (error) {
      setPhoto(previous.photo);
      setOriginalPhoto(previous.originalPhoto);
      setUploadedPhotoId(previous.uploadedPhotoId);
      Alert.alert('照片上传失败', error instanceof Error ? error.message : '请稍后重试。');
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const startTryOn = async () => {
    if (!selectedProduct || uploadedPhotoId === null || isCreatingPreview) return;
    setGarmentSheetVisible(false);
    setIsCreatingPreview(true);
    setShowOriginal(false);
    if (originalPhoto) setPhoto(originalPhoto);
    setPreviewStatus(null);
    try {
      const created = await createTryOnPreview(
        uploadedPhotoId,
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
  const selectedInCart = selectedProductId !== null && cartProductIds.includes(selectedProductId);
  const canDressUp = uploadedPhotoId !== null && !isUploadingPhoto && !isCreatingPreview;

  const addToCart = () => {
    if (selectedProductId === null || cartProductIds.includes(selectedProductId)) return;
    setCartProductIds(current => [...current, selectedProductId]);
  };
  const showingExample = !originalPhoto;
  const photoBusy = isPickingPhoto || isUploadingPhoto || isCreatingPreview;
  const photoActionLabel = isPickingPhoto ? '正在打开…' : isUploadingPhoto ? '上传中…' : '更换照片';
  // 已上传、尚未生成试穿效果时不显示状态标签。
  const canvasStatus = previewStatus ?? (showOriginal || photo === originalPhoto ? null : '试穿预览');

  return (
    <GlassScreen>
      {/* 图片从屏幕最顶端铺起，标题栏与控件浮在图片上。 */}
      <View style={styles.modelCanvas}>
        {photo ? (
          <Image source={{ uri: showOriginal && originalPhoto ? originalPhoto : photo }} resizeMode="cover" style={[styles.modelImage, flipped && styles.flipped, zoomed && styles.zoomed]} />
        ) : (
            <Image source={{ uri: 'https://lh3.googleusercontent.com/aida-public/AB6AXuC3CSqh-z98QFINpSJO5D1ZzABS4Ovb6u0ONA99jIKJ4Puw2KD2rtkW4GsPoizy8m_HlIvFzGnT614nIBXbaiIYxDU7TGwWDHOs2DtEufbIuNMVyvZpwBV8jRPbMTyJvcitnRndDbOjwvc_InEqrzlpraTArITDkjGWikgbQBkiIeNF2lsJYAsf5yMwP1BqhK6iid0aSQKJJNZW_c2aHePK9TjpHqIyCZpBkUIlhEev' }} resizeMode="cover" style={[styles.modelImage, flipped && styles.flipped, zoomed && styles.zoomed]} />
        )}
        <SafeAreaView edges={['top', 'left', 'right']}>
          <View style={styles.header}>
            <GlassBackToolbar title="" onBack={() => router.back()} />
            {!showingExample && (
              <ContentPressable
                accessibilityLabel="还原搭配"
                onPress={() => {
                  setSelectedProductId(null);
                  setFlipped(false);
                  setZoomed(false);
                }}
                surfaceStyle={styles.resetButton}
              >
                <Ionicons name="refresh-outline" size={22} color={palette.subtleForeground} accessible={false} />
              </ContentPressable>
            )}
          </View>
          <View style={styles.canvasOverlay}>
            {canvasStatus && (
              <View style={styles.readyBadge}>
                <View style={styles.readyDot} />
                <Text dynamicTypeRamp="caption1" style={styles.readyText}>{canvasStatus}</Text>
              </View>
            )}
            {!showingExample && (
              <View style={styles.canvasControls}>
                <RoundControl label="对比原图" icon="git-compare-outline" onPress={() => setShowOriginal(value => !value)} />
                <RoundControl label="翻转视角" icon="sync-outline" onPress={() => setFlipped(value => !value)} />
                <RoundControl label="放大预览" icon="search-outline" onPress={() => setZoomed(value => !value)} />
                <RoundControl label="商品列表" icon="list-outline" onPress={() => setGarmentSheetVisible(true)} />
              </View>
            )}
          </View>
        </SafeAreaView>
        {/* 底部操作栏：与首页 TabBar 同一风格的悬浮玻璃胶囊，靠右悬浮。 */}
        <View
          style={[styles.footer, showingExample && styles.exampleFooter, {
            paddingBottom: Math.max(insets.bottom, 12),
            paddingLeft: insets.left + FOOTER_SIDE_MARGIN,
            paddingRight: insets.right + FOOTER_SIDE_MARGIN,
          }]}
        >
          {showingExample ? (
            <DarkButton
              size="large"
              label={isPickingPhoto ? '正在打开…' : '上传照片'}
              accessibilityLabel="上传照片，开始试穿"
              loading={isPickingPhoto}
              onPress={pickPhoto}
              style={styles.exampleUpload}
            />
          ) : (
            <GlassToolbar accessibilityLabel="打扮操作栏" style={styles.footerBar}>
              <BarAction
                icon="image-outline"
                label={photoActionLabel}
                disabled={photoBusy}
                onPress={pickPhoto}
              />
              <BarAction
                icon="shirt-outline"
                label={isCreatingPreview ? '生成中…' : '打扮'}
                accessibilityLabel={isCreatingPreview ? '正在生成试穿效果' : '打扮，选择服装'}
                disabled={!canDressUp}
                onPress={() => setGarmentSheetVisible(true)}
              />
              <BarAction
                icon={selectedInCart ? 'cart' : 'cart-outline'}
                label={selectedInCart ? '已加购' : '加购'}
                accessibilityLabel={selectedInCart ? '已加入购物车' : '添加购物车'}
                disabled={!selectedProduct || photoBusy}
                onPress={addToCart}
              />
            </GlassToolbar>
          )}
        </View>
      </View>

      <BottomSheet
        visible={garmentSheetVisible}
        title="单品试穿库"
        onClose={() => setGarmentSheetVisible(false)}
        closeVariant="glass-icon"
        dismissOnBackdropPress
        expanded
      >
        {/* 分类筛选固定在列表上方，横向滚动时一直滑到弹窗边缘。 */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroller} contentContainerStyle={styles.categoryList}>
          <Pill label="全部" active={categoryId === null} onPress={() => selectCategory(null)} />
          {categories.map(item => <Pill key={item.category_id} label={item.name} active={categoryId === item.category_id} onPress={() => selectCategory(item.category_id)} />)}
        </ScrollView>
        <BottomSheetScrollView contentContainerStyle={styles.sheetContent} showsVerticalScrollIndicator={false} onScroll={({ nativeEvent }) => {
          const { layoutMeasurement, contentOffset, contentSize } = nativeEvent;
          if (layoutMeasurement.height + contentOffset.y >= contentSize.height - 240) loadMore();
        }} scrollEventThrottle={250}>
          <View style={styles.grid}>
            {visibleProducts.map(item => {
              const selected = selectedProductId === item.product_id;
              return (
                <Pressable
                  key={item.product_id}
                  onPress={() => setSelectedProductId(item.product_id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={item.name}
                  style={({ pressed }) => [styles.garmentCard, { width: cardWidth }, selected && styles.garmentCardSelected, pressed && styles.pressed]}
                >
                  {item.cover?.image_url ? (
                    <Image source={{ uri: item.cover.image_url }} resizeMode="contain" style={[styles.garmentImage, { height: garmentImageHeight }]} />
                  ) : (
                    <View style={[styles.garmentImage, styles.garmentImagePlaceholder, { height: garmentImageHeight }]}>
                      <Ionicons name="shirt-outline" size={32} color={palette.disabledForeground} accessible={false} />
                    </View>
                  )}
                  {/* 选中不只靠边框颜色，同时给一个勾选标记。 */}
                  {selected && <View style={styles.selectedBadge}><Ionicons name="checkmark" size={16} color={palette.primaryForeground} accessible={false} /></View>}
                  <Text dynamicTypeRamp="subheadline" style={styles.garmentName}>{item.name}</Text>
                </Pressable>
              );
            })}
          </View>
          {loading && <ActivityIndicator color={palette.primary} />}
          {requestError && <View style={styles.listMessage}><Text dynamicTypeRamp="footnote" style={styles.listMessageText}>{requestError}</Text><Pressable onPress={() => void loadPage(products.length ? page + 1 : 1, products.length === 0)} accessibilityRole="button" style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}><Text dynamicTypeRamp="footnote" style={styles.retryText}>重试</Text></Pressable></View>}
          {!loading && !requestError && visibleProducts.length === 0 && <Text dynamicTypeRamp="footnote" style={styles.listMessageText}>暂无商品</Text>}
          {loadingMore && <View style={styles.listMessage}><ActivityIndicator color={palette.primary} /><Text dynamicTypeRamp="footnote" style={styles.listMessageText}>正在加载更多…</Text></View>}
          {/* 筛选后列表可能不足一屏而无法滚动触发加载，保留一个可点击的入口。 */}
          {!loading && !loadingMore && !requestError && hasMore && <Pressable onPress={loadMore} accessibilityRole="button" style={({ pressed }) => [styles.listMessage, pressed && styles.pressed]}><Text dynamicTypeRamp="footnote" style={styles.retryText}>加载更多</Text></Pressable>}
          {!loading && !loadingMore && !hasMore && products.length > 0 && <Text dynamicTypeRamp="footnote" style={styles.listMessageText}>没有更多商品了</Text>}
        </BottomSheetScrollView>
        <DarkButton size="large" label="确定" disabled={!selectedProduct} onPress={() => void startTryOn()} style={styles.sheetSubmit} />
      </BottomSheet>
    </GlassScreen>
  );
}

function RoundControl({ label, icon, onPress }: { label: string; icon: React.ComponentProps<typeof Ionicons>['name']; onPress: () => void }) {
  const styles = useStyles();
  const palette = usePalette();
  return <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.roundControl, pressed && styles.pressed]}><Ionicons name={icon} size={18} color={palette.foreground} accessible={false} /></Pressable>;
}

/** 玻璃操作栏里的一项：图标在上、文字在下，和 TabBar 的项同样的排布。 */
function BarAction({ label, accessibilityLabel, icon, disabled, onPress }: { label: string; accessibilityLabel?: string; icon: React.ComponentProps<typeof Ionicons>['name']; disabled?: boolean; onPress: () => void }) {
  const styles = useStyles();
  const palette = usePalette();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [styles.barAction, pressed && styles.barActionPressed, disabled && styles.disabled]}
    >
      <Ionicons name={icon} size={22} color={palette.foreground} accessible={false} />
      <Text dynamicTypeRamp="caption1" style={styles.barActionLabel}>{label}</Text>
    </Pressable>
  );
}

function Pill({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const styles = useStyles();
  return <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: active }} style={({ pressed }) => [styles.pill, active && styles.pillActive, pressed && styles.pressed]}><Text dynamicTypeRamp="footnote" style={[styles.pillText, active && styles.pillTextActive]}>{label}</Text></Pressable>;
}

const useStyles = createStyles((palette, _featureColors, dark) => ({
  header: { minHeight: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, gap: 8 },
  resetButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  modelCanvas: { flex: 1, overflow: 'hidden', justifyContent: 'space-between' },
  canvasOverlay: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, paddingHorizontal: 12, paddingTop: 4 },
  // 胶囊靠右悬浮，宽度随内容收紧。示例状态下上传按钮横向拉满。
  footer: { alignItems: 'flex-end' },
  exampleFooter: { alignSelf: 'stretch', alignItems: 'stretch' },
  exampleUpload: { alignSelf: 'stretch' },
  // 高度、内边距和项圆角沿用首页 TabBar：最小高度 58、内边距 4、项圆角 25。
  footerBar: { minHeight: 58, alignItems: 'stretch', columnGap: 4, paddingHorizontal: 4, paddingVertical: 4, borderRadius: 30 },
  // 为「生成中…」预留宽度，避免胶囊宽度跳动。
  barAction: { minWidth: 84, minHeight: 50, alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 25 },
  barActionPressed: { backgroundColor: palette.pressedOverlay },
  barActionLabel: { ...Typography.caption1Emphasized, color: palette.foreground, textAlign: 'center' },
  modelImage: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  flipped: { transform: [{ scaleX: -1 }] },
  zoomed: { transform: [{ scale: 1.18 }] },
  readyBadge: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 11, paddingVertical: 8, borderRadius: 18, borderWidth: 1, borderColor: palette.border, backgroundColor: dark ? 'rgba(28,28,30,0.94)' : 'rgba(255,255,255,0.94)' },
  readyDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: palette.success },
  readyText: { ...Typography.caption1Emphasized, color: palette.foreground },
  // 左侧状态标签可能不显示，用 auto 外边距让按钮始终靠右。
  canvasControls: { marginLeft: 'auto', gap: 8 },
  roundControl: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: palette.border, borderRadius: 22, backgroundColor: dark ? 'rgba(28,28,30,0.95)' : 'rgba(255,255,255,0.95)' },
  sheetContent: { gap: 14, paddingBottom: 4 },
  // 弹窗内容底边距是 20，再叠加底部安全区。收回 8，让按钮离底边更近，同时仍避开横条。
  sheetSubmit: { flexShrink: 0, marginBottom: -8 },
  pressed: { opacity: DIMMED_OPACITY },
  disabled: { opacity: DISABLED_OPACITY },
  // 抵消弹窗的左右内边距，让筛选条滚到弹窗边缘；内容仍从内边距处起排。
  categoryScroller: { flexGrow: 0, flexShrink: 0, marginHorizontal: -SHEET_PADDING },
  categoryList: { gap: 8, paddingHorizontal: SHEET_PADDING, paddingVertical: 2 },
  pill: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 15, borderWidth: 1, borderColor: palette.border, borderRadius: 22, backgroundColor: palette.surface },
  pillActive: { borderColor: palette.primary, backgroundColor: palette.primary },
  pillText: { ...Typography.subheadEmphasized, color: palette.subtleForeground },
  pillTextActive: { color: palette.primaryForeground },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  listMessage: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  listMessageText: { ...Typography.footnote, color: palette.mutedForeground, textAlign: 'center' },
  retryButton: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  retryText: { ...Typography.footnoteEmphasized, color: palette.primary },
  // 图片贴着卡片的上、左、右边铺满，由卡片的圆角裁切，不再是卡片里套一个带圆角的灰框。
  garmentCard: { overflow: 'hidden', borderWidth: 2, borderColor: palette.border, borderRadius: 16, backgroundColor: palette.surface },
  garmentCardSelected: { borderColor: palette.primary },
  garmentImage: { width: '100%', backgroundColor: palette.muted },
  garmentImagePlaceholder: { alignItems: 'center', justifyContent: 'center', backgroundColor: palette.fill },
  selectedBadge: { position: 'absolute', top: 8, right: 8, width: 24, height: 24, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: palette.primary },
  garmentName: { ...Typography.subheadEmphasized, color: palette.foreground, paddingHorizontal: 12, paddingVertical: 10 },
}));
