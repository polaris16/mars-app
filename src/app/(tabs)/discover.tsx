import { ContentPressable } from '@/components/content-surface';
import { GlassScreen } from '@/components/glass-surface';
import { createStyles, useFeatureColors, usePalette } from '@/hooks/use-theme';
import { Typography } from '@/constants/typography';

import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

export default function DiscoverScreen() {
  const styles = useStyles();
  const palette = usePalette();
  const featureColors = useFeatureColors();
  const insets = useSafeAreaInsets();

  return (
    <GlassScreen>
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.fill}>
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 110 + insets.bottom }]} showsVerticalScrollIndicator={false}>
          <Text accessibilityRole="header" dynamicTypeRamp="largeTitle" style={styles.title}>发现</Text>
          <Text dynamicTypeRamp="subheadline" style={styles.subtitle}>探索更多有趣玩法</Text>

          <ContentPressable accessibilityLabel="打扮，虚拟换装入口" onPress={() => router.push('/try-on')} surfaceStyle={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.iconBadge}>
                <Ionicons name="shirt-outline" size={23} color={palette.foreground} accessible={false} />
              </View>
              <View style={styles.cardCopy}>
                <Text accessibilityRole="header" dynamicTypeRamp="title2" style={styles.cardTitle}>打扮</Text>
                <Text dynamicTypeRamp="subheadline" style={styles.description}>上传照片或视频，试试不同穿搭</Text>
              </View>
            </View>
            <View style={styles.cardArtwork} accessible={false} importantForAccessibility="no-hide-descendants">
              <View style={styles.artworkGlow} />
              <View style={styles.artworkTileBack}>
                <Ionicons name="sparkles" size={20} color={featureColors.tryOnArtwork.sparkle} />
              </View>
              <View style={styles.artworkTileFront}>
                <Ionicons name="shirt-outline" size={38} color={featureColors.tryOnArtwork.icon} />
              </View>
              <View style={styles.artworkTag}><Ionicons name="images-outline" size={14} color={featureColors.tryOnArtwork.label} /><Text dynamicTypeRamp="caption1" style={styles.artworkTagText}>照片 · 视频</Text></View>
            </View>
            <View style={styles.cardFooter}>
              <View style={styles.arrowCircle}><Ionicons name="arrow-forward" size={17} color={palette.primaryForeground} accessible={false} /></View>
            </View>
          </ContentPressable>
        </ScrollView>
      </SafeAreaView>
    </GlassScreen>
  );
}

const useStyles = createStyles((palette, featureColors, dark) => ({
  fill: { flex: 1, backgroundColor: palette.screen },
  content: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 24, width: '100%', maxWidth: 640, alignSelf: 'center' },
  title: { ...Typography.largeTitle, color: palette.foreground },
  subtitle: { ...Typography.subhead, color: palette.mutedForeground, marginTop: 6, marginBottom: 28 },
  card: { padding: 20, borderRadius: 28, overflow: 'hidden' },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBadge: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 16, backgroundColor: palette.screen },
  cardCopy: { flex: 1, minWidth: 0, gap: 4 },
  cardTitle: { ...Typography.title2, color: palette.foreground },
  description: { ...Typography.subhead, color: palette.mutedForeground },
  cardArtwork: { height: 188, marginTop: 18, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: featureColors.tryOnArtwork.surface },
  artworkGlow: { position: 'absolute', width: 180, height: 180, borderRadius: 90, backgroundColor: featureColors.tryOnArtwork.glow },
  artworkTileBack: { position: 'absolute', top: 28, right: '26%', width: 68, height: 88, alignItems: 'center', justifyContent: 'flex-start', paddingTop: 11, borderRadius: 20, backgroundColor: featureColors.tryOnArtwork.tileBack, transform: [{ rotate: '12deg' }] },
  artworkTileFront: { width: 94, height: 116, alignItems: 'center', justifyContent: 'center', borderRadius: 24, backgroundColor: palette.surface, shadowColor: featureColors.tryOnArtwork.shadow, shadowOpacity: 0.12, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 3 },
  artworkTag: { position: 'absolute', left: 14, bottom: 14, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 11, paddingVertical: 8, borderRadius: 18, backgroundColor: dark ? 'rgba(28,28,30,0.9)' : 'rgba(255,255,255,0.9)' },
  artworkTagText: { ...Typography.caption1, color: featureColors.tryOnArtwork.label },
  cardFooter: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 16 },
  arrowCircle: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: palette.primary },
}));
