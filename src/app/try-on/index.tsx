import { router } from 'expo-router';
import {
  CircleCheck,
  FlipHorizontal2,
  Image as ImageIcon,
  List,
  RotateCcw,
  Shirt,
  ShoppingCart,
  SquareSplitHorizontal,
  ZoomIn,
  ZoomOut,
  type LucideIcon,
} from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Image, Pressable, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { GarmentSheet } from '@/components/try-on/garment-sheet';
import { ContentPressable } from '@/components/ui/common/content-surface';
import { DarkButton } from '@/components/ui/common/dark-button';
import { GlassBackToolbar } from '@/components/ui/common/glass-back-toolbar';
import { GlassScreen, GlassToolbar } from '@/components/ui/common/glass-surface';
import { Button } from '@/components/ui/gluestack/button';
import { Spinner } from '@/components/ui/gluestack/spinner';
import { DISABLED_OPACITY } from '@/constants/interaction';
import { Typography } from '@/constants/typography';
import { useTryOnPhoto } from '@/features/try-on/use-try-on-photo';
import { useTryOnProducts } from '@/features/try-on/use-try-on-products';
import { createStyles, usePalette } from '@/hooks/use-theme';
import { redirectToError } from '@/utils/redirect-to-error';

/** 底部玻璃胶囊距屏幕侧边的距离。 */
const FOOTER_SIDE_MARGIN = 20;

export default function TryOnScreen() {
  const styles = useStyles();
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const catalog = useTryOnProducts(redirectToError);
  const { selectedProduct } = catalog;
  const {
    photo, originalPhoto, showOriginal, toggleOriginal,
    isUploadingPhoto, isCreatingPreview, canDressUp,
    pickPhoto, startTryOn,
  } = useTryOnPhoto({
    onPermissionDenied: () => Alert.alert('需要访问权限', '请允许访问照片图库后上传试装照片。'),
    onError: redirectToError,
  });
  const [flipped, setFlipped] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [garmentSheetVisible, setGarmentSheetVisible] = useState(false);
  const [cartProductIds, setCartProductIds] = useState<number[]>([]);

  const confirmGarment = () => {
    if (!selectedProduct || !canDressUp) return;
    setGarmentSheetVisible(false);
    startTryOn(selectedProduct);
  };

  const selectedProductId = selectedProduct?.product_id ?? null;
  const selectedInCart = selectedProductId !== null && cartProductIds.includes(selectedProductId);

  const addToCart = () => {
    if (selectedProductId === null || cartProductIds.includes(selectedProductId)) return;
    setCartProductIds(current => [...current, selectedProductId]);
  };
  const showingExample = !originalPhoto;
  const photoBusy = isUploadingPhoto || isCreatingPreview;
  const photoActionLabel = '更换照片';
  // 已上传、尚未生成试穿效果时不显示状态标签。
  const canvasStatus = showOriginal || photo === originalPhoto ? null : '试穿预览';

  return (
    <GlassScreen>
      {/* 图片从屏幕最顶端铺起，标题栏与控件浮在图片上。 */}
      <View style={styles.modelCanvas}>
        {photo ? (
          <Image source={{ uri: showOriginal && originalPhoto ? originalPhoto : photo }} resizeMode="cover" style={[styles.modelImage, flipped && styles.flipped, zoomed && styles.zoomed]} />
        ) : (
          <Image source={{ uri: 'https://magic2025.oss-rg-china-mainland.aliyuncs.com/meike/tryon.png' }} resizeMode="cover" style={[styles.modelImage, flipped && styles.flipped, zoomed && styles.zoomed]} />
        )}
        {photoBusy && (
          <View pointerEvents="none" style={styles.busyOverlay}>
            <View
              accessible
              accessibilityRole="progressbar"
              accessibilityLabel={isUploadingPhoto ? '正在上传照片' : '正在生成试穿效果'}
              accessibilityLiveRegion="polite"
              style={styles.busyIndicator}
            >
              <Spinner size="large" color={palette.mediaForeground} accessible={false} />
            </View>
          </View>
        )}
        <SafeAreaView edges={['top', 'left', 'right']}>
          <View style={styles.header}>
            <GlassBackToolbar title="" onBack={() => router.back()} />
            {!showingExample && (
              <ContentPressable
                accessibilityLabel="还原搭配"
                onPress={() => {
                  catalog.selectProduct(null);
                  setFlipped(false);
                  setZoomed(false);
                }}
                surfaceStyle={styles.resetButton}
              >
                <RotateCcw size={22} color={palette.subtleForeground} strokeWidth={2} accessible={false} />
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
                <RoundControl label="对比原图" icon={SquareSplitHorizontal} active={showOriginal} onPress={toggleOriginal} />
                <RoundControl label="翻转视角" icon={FlipHorizontal2} active={flipped} onPress={() => setFlipped(value => !value)} />
                <RoundControl label="放大预览" icon={zoomed ? ZoomOut : ZoomIn} active={zoomed} onPress={() => setZoomed(value => !value)} />
                <RoundControl label="商品列表" icon={List} onPress={() => setGarmentSheetVisible(true)} />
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
              label="上传照片"
              leadingIcon={ImageIcon}
              accessibilityLabel="上传照片，开始试穿"
              onPress={pickPhoto}
              style={styles.exampleUpload}
            />
          ) : (
            <GlassToolbar accessibilityLabel="打扮操作栏" style={styles.footerBar}>
              <BarAction
                icon={ImageIcon}
                label={photoActionLabel}
                disabled={photoBusy}
                onPress={pickPhoto}
              />
              <BarAction
                icon={Shirt}
                label="打扮"
                accessibilityLabel="打扮，选择服装"
                disabled={!canDressUp}
                onPress={() => setGarmentSheetVisible(true)}
              />
              <BarAction
                icon={selectedInCart ? CircleCheck : ShoppingCart}
                active={selectedInCart}
                label={selectedInCart ? '已加购' : '加购'}
                accessibilityLabel={selectedInCart ? '已加入购物车' : '添加购物车'}
                disabled={!selectedProduct || photoBusy}
                onPress={addToCart}
              />
            </GlassToolbar>
          )}
        </View>
      </View>

      <GarmentSheet
        {...catalog}
        visible={garmentSheetVisible}
        onClose={() => setGarmentSheetVisible(false)}
        onConfirm={confirmGarment}
      />
    </GlassScreen>
  );
}

function RoundControl({ label, icon, active, onPress }: { label: string; icon: LucideIcon; active?: boolean; onPress: () => void }) {
  const styles = useStyles();
  const palette = usePalette();
  const Icon = icon;
  return (
    <Button
      action={active ? 'primary' : 'surface'}
      size="sm"
      onPress={onPress}
      accessibilityLabel={label}
      accessibilityState={active !== undefined ? { selected: active } : undefined}
      style={[styles.roundControl, active && styles.roundControlActive]}
    >
      <Icon size={18} color={active ? palette.primaryForeground : palette.foreground} strokeWidth={2} accessible={false} />
    </Button>
  );
}

/** 玻璃操作栏里的一项：图标在上、文字在下，和 TabBar 的项同样的排布。 */
function BarAction({ label, accessibilityLabel, icon, active, disabled, onPress }: { label: string; accessibilityLabel?: string; icon: LucideIcon; active?: boolean; disabled?: boolean; onPress: () => void }) {
  const styles = useStyles();
  const palette = usePalette();
  const Icon = icon;
  const tint = active ? palette.accent : palette.foreground;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled, selected: active }}
      style={({ pressed }) => [styles.barAction, pressed && styles.barActionPressed, disabled && styles.disabled]}
    >
      <Icon size={22} color={tint} strokeWidth={active ? 2.25 : 2} accessible={false} />
      <Text dynamicTypeRamp="caption1" style={[styles.barActionLabel, active && styles.barActionLabelActive]}>{label}</Text>
    </Pressable>
  );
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
  barAction: { minWidth: 84, minHeight: 50, alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 25 },
  barActionPressed: { backgroundColor: palette.pressedOverlay },
  barActionLabel: { ...Typography.caption1Emphasized, color: palette.foreground, textAlign: 'center' },
  barActionLabelActive: { color: palette.accent },
  modelImage: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  busyOverlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  // 深色半透明底让转圈在任何照片上都看得清。
  busyIndicator: { width: 72, height: 72, alignItems: 'center', justifyContent: 'center', borderRadius: 20, backgroundColor: 'rgba(23,23,23,0.6)' },
  flipped: { transform: [{ scaleX: -1 }] },
  zoomed: { transform: [{ scale: 1.18 }] },
  readyBadge: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 11, paddingVertical: 8, borderRadius: 18, borderWidth: 1, borderColor: palette.border, backgroundColor: dark ? 'rgba(28,28,30,0.94)' : 'rgba(255,255,255,0.94)' },
  readyDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: palette.success },
  readyText: { ...Typography.caption1Emphasized, color: palette.foreground },
  // 左侧状态标签可能不显示，用 auto 外边距让按钮始终靠右。
  canvasControls: { marginLeft: 'auto', gap: 8 },
  roundControl: { width: 44, height: 44, paddingHorizontal: 0, paddingVertical: 0, borderWidth: 1, borderColor: palette.border, borderRadius: 22, backgroundColor: dark ? 'rgba(28,28,30,0.95)' : 'rgba(255,255,255,0.95)' },
  roundControlActive: { borderColor: palette.primary, backgroundColor: palette.primary },
  disabled: { opacity: DISABLED_OPACITY },
}));
