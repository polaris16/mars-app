import { Image } from 'expo-image';
import { Check, Shirt } from 'lucide-react-native';
import { ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomSheet, BottomSheetScrollView, SHEET_MAX_WIDTH, SHEET_PADDING } from '@/components/ui/common/bottom-sheet';
import { ContentPressable } from '@/components/ui/common/content-surface';
import { DarkButton } from '@/components/ui/common/dark-button';
import { ListLoadingFooter, ScreenLoading } from '@/components/ui/common/screen-loading';
import { Button, ButtonText } from '@/components/ui/gluestack/button';
import { Typography } from '@/constants/typography';
import { createStyles, usePalette } from '@/hooks/use-theme';
import type { Product, ProductCategory } from '@/types/product';

const CARD_PADDING = 12;
const CARD_RADIUS = 24;
const SELECTED_BORDER = 2;

type GarmentSheetProps = {
  visible: boolean;
  onClose: () => void;
  onConfirm: () => void;
  categories: ProductCategory[];
  categoryId: number | null;
  selectCategory: (id: number | null) => void;
  products: Product[];
  selectedProduct: Product | undefined;
  selectProduct: (id: number) => void;
  loading: boolean;
  loadingMore: boolean;
  hasProducts: boolean;
  hasMore: boolean;
  loadMore: () => void;
};

export function GarmentSheet({
  visible, onClose, onConfirm,
  categories, categoryId, selectCategory,
  products, selectedProduct, selectProduct,
  loading, loadingMore, hasProducts, hasMore, loadMore,
}: GarmentSheetProps) {
  const styles = useStyles();
  const palette = usePalette();
  const { width, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const gap = 12;
  const useSingleColumn = fontScale >= 1.5 || width < 340;
  // 服装列表在弹窗内：与 BottomSheet 的横向安全区及最大宽度公式一致。
  const sheetMargin = Math.max(insets.left, insets.right, (width - SHEET_MAX_WIDTH) / 2);
  const sheetContentWidth = Math.max(0, width - sheetMargin * 2 - SHEET_PADDING * 2);
  const cardWidth = useSingleColumn ? sheetContentWidth : (sheetContentWidth - gap) / 2;

  return (
    <BottomSheet visible={visible} title="单品试穿库" onClose={onClose} dismissOnBackdropPress expanded>
      {loading ? <ScreenLoading label="正在加载商品" /> : (
        <>
          {/* 分类筛选固定在列表上方，横向滚动时一直滑到弹窗边缘。 */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroller} contentContainerStyle={styles.categoryList}>
            <Pill label="全部" active={categoryId === null} onPress={() => selectCategory(null)} />
            {categories.map(item => (
              <Pill key={item.category_id} label={item.name} active={categoryId === item.category_id} onPress={() => selectCategory(item.category_id)} />
            ))}
          </ScrollView>
          <BottomSheetScrollView
            contentContainerStyle={styles.sheetContent}
            showsVerticalScrollIndicator={false}
            onScroll={({ nativeEvent }) => {
              const { layoutMeasurement, contentOffset, contentSize } = nativeEvent;
              if (layoutMeasurement.height + contentOffset.y >= contentSize.height - 240) loadMore();
            }}
            scrollEventThrottle={250}
          >
            <View style={styles.grid}>
              {products.map(item => {
                const selected = selectedProduct?.product_id === item.product_id;
                const category = categories.find(({ category_id }) => category_id === item.category_id)?.name;
                return (
                  <ContentPressable
                    key={item.product_id}
                    tone="muted"
                    onPress={() => selectProduct(item.product_id)}
                    accessibilityState={{ selected }}
                    accessibilityLabel={[item.name, category].filter(Boolean).join('，')}
                    style={{ width: cardWidth }}
                    surfaceStyle={styles.garmentCard}
                  >
                    <View style={[styles.garmentFrame, useSingleColumn && styles.garmentFrameCapped]}>
                      {item.cover?.image_url ? (
                        <Image source={item.cover.image_url} contentFit="cover" style={styles.garmentImage} accessible={false} />
                      ) : (
                        <Shirt size={32} color={palette.disabledForeground} strokeWidth={2} accessible={false} />
                      )}
                      {/* 选中不只靠边框颜色，同时给一个勾选标记。 */}
                      {selected && (
                        <View style={styles.selectedBadge}>
                          <Check size={15} color={palette.primaryForeground} strokeWidth={2.5} accessible={false} />
                        </View>
                      )}
                    </View>
                    <View style={styles.garmentDetails}>
                      <Text dynamicTypeRamp="headline" style={styles.garmentName}>{item.name}</Text>
                      {category ? <Text dynamicTypeRamp="caption1" style={styles.garmentCategory}>{category}</Text> : null}
                    </View>
                    {selected && <View pointerEvents="none" style={styles.selectedRing} />}
                  </ContentPressable>
                );
              })}
            </View>
            {products.length === 0 && <Text dynamicTypeRamp="footnote" style={styles.listMessageText}>暂无商品</Text>}
            {loadingMore && <ListLoadingFooter />}
            {/* 筛选后列表可能不足一屏而无法滚动触发加载，保留一个可点击的入口。 */}
            {!loadingMore && hasMore && (
              <Button variant="link" size="sm" onPress={loadMore} style={styles.listMessage}>
                <ButtonText style={styles.retryText}>加载更多</ButtonText>
              </Button>
            )}
            {!loadingMore && !hasMore && hasProducts && <Text dynamicTypeRamp="footnote" style={styles.listMessageText}>没有更多</Text>}
          </BottomSheetScrollView>
        </>
      )}
      <DarkButton size="large" label="确定" disabled={!selectedProduct} onPress={onConfirm} style={styles.sheetSubmit} />
    </BottomSheet>
  );
}

function Pill({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const styles = useStyles();
  return (
    <Button
      // 与首页话题筛选同款；弹窗是 `surface` 底，未选中项改用 `muted` 底才看得见。
      action={active ? 'primary' : 'muted'}
      size="sm"
      onPress={onPress}
      accessibilityState={{ selected: active }}
      style={styles.pill}
    >
      <ButtonText style={active ? undefined : styles.pillLabel}>{label}</ButtonText>
    </Button>
  );
}

const useStyles = createStyles(palette => ({
  sheetContent: { gap: 14, paddingBottom: 4 },
  // 弹窗内容底边距是 20，再叠加底部安全区。收回 8，让按钮离底边更近，同时仍避开横条。
  sheetSubmit: { flexShrink: 0, marginBottom: -8 },
  // 抵消弹窗的左右内边距，让筛选条滚到弹窗边缘；内容仍从内边距处起排。
  categoryScroller: { flexGrow: 0, flexShrink: 0, marginHorizontal: -SHEET_PADDING },
  categoryList: { gap: 8, paddingHorizontal: SHEET_PADDING, paddingVertical: 2 },
  pill: { paddingVertical: 8 },
  pillLabel: { color: palette.subtleForeground },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  listMessage: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  listMessageText: { ...Typography.footnote, color: palette.mutedForeground, textAlign: 'center' },
  retryText: { ...Typography.footnoteEmphasized, color: palette.primary },
  // 图像贴齐卡片左右和顶部，并铺满 4:5 图框；文字区保留内边距。圆角裁切避免图片溢出卡片。
  garmentCard: { flexGrow: 1, overflow: 'hidden', paddingBottom: CARD_PADDING, borderRadius: CARD_RADIUS },
  garmentFrame: { width: '100%', aspectRatio: 4 / 5, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: palette.fill },
  // 单列时卡片很宽，限制高度避免一张图占满一屏。
  garmentFrameCapped: { maxHeight: 240 },
  garmentImage: { width: '100%', height: '100%' },
  selectedBadge: { position: 'absolute', top: 8, right: 8, width: 24, height: 24, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: palette.primary },
  // 选中描边叠在卡片上，图像仍贴边。
  selectedRing: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderWidth: SELECTED_BORDER, borderColor: palette.primary, borderRadius: CARD_RADIUS },
  garmentDetails: { gap: 5, paddingHorizontal: CARD_PADDING, paddingTop: 10 },
  garmentName: { ...Typography.headline, color: palette.foreground },
  garmentCategory: { ...Typography.caption1, color: palette.mutedForeground },
}));
