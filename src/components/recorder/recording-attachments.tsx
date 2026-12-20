import { AppModal } from '@/components/ui/common/app-modal';
import { ContentSurface } from '@/components/ui/common/content-surface';
import { ScreenLoading } from '@/components/ui/common/screen-loading';
import { DarkButton } from '@/components/ui/common/dark-button';
import { createStyles, usePalette } from '@/hooks/use-theme';
import { DIMMED_OPACITY } from '@/constants/interaction';
import { Typography } from '@/constants/typography';
import { sha256File, uploadFileToOss } from '@/services/oss-utils';
import {
  completeAndAttachRecordingAssets,
  deleteRecordingAttachment,
  getRecordingAttachments,
  requestAttachmentUploadAuthorizations,
} from '@/services/recordingService';
import type { AttachmentUploadAuthorizationItem, RecordingAttachment } from '@/types/recording';
import { redirectToError } from '@/utils/redirect-to-error';
import { Images, Music, Paperclip, Play, Plus, ShieldCheck, Trash2, Video } from 'lucide-react-native';
import { File } from 'expo-file-system';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useVideoPlayer, VideoView, type VideoThumbnail } from 'expo-video';
import { useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type MediaItem = ImagePicker.ImagePickerAsset & { localId: string; contentType: string; mediaType: 'image' | 'video' | 'audio' };

function UploadedAttachmentTile({
  attachment,
  width,
  selected,
  onSelect,
  onPlayVideo,
  onRemove,
}: {
  attachment: RecordingAttachment;
  width: number;
  selected: boolean;
  onSelect: () => void;
  onPlayVideo: () => void;
  onRemove: () => void;
}) {
  const styles = useStyles();
  const palette = usePalette();
  const mediaType = attachment.asset?.media_type;
  const downloadUrl = attachment.asset?.download_url ?? null;
  const player = useVideoPlayer(mediaType === 'video' ? downloadUrl : null);
  const [thumbnail, setThumbnail] = useState<VideoThumbnail | null>(null);

  useEffect(() => {
    if (mediaType !== 'video' || !downloadUrl) return;
    let active = true;
    player.generateThumbnailsAsync(0)
      .then(images => { if (active && images[0]) setThumbnail(images[0]); })
      .catch(() => undefined);
    return () => { active = false; };
  }, [downloadUrl, mediaType, player]);

  return (
    <View style={[styles.tile, { width }]}>
      <Pressable
        onPress={mediaType === 'video' ? onPlayVideo : onSelect}
        accessibilityRole="button"
        accessibilityLabel={`${mediaType === 'video' ? '播放视频' : '附件'}：${attachment.asset?.filename ?? `附件 ${attachment.attachment_id}`}`}
        style={({ pressed }) => [styles.fill, pressed && styles.pressedDim]}
      >
        {mediaType === 'image' && downloadUrl
          ? <Image source={{ uri: downloadUrl }} style={styles.fullSize} contentFit="cover" />
          : mediaType === 'video' && thumbnail
            ? <Image source={thumbnail} style={styles.fullSize} contentFit="cover" />
            : (
              <View style={styles.tileIcon}>
                {mediaType === 'video'
                  ? <Video size={38} color={palette.subtleForeground} strokeWidth={2} accessible={false} />
                  : mediaType === 'audio'
                    ? <Music size={38} color={palette.subtleForeground} strokeWidth={2} accessible={false} />
                    : <Paperclip size={38} color={palette.subtleForeground} strokeWidth={2} accessible={false} />}
              </View>
            )}
        {mediaType === 'video' && <View pointerEvents="none" style={styles.playOverlay}><View style={styles.playBadge}><Play size={18} color={palette.mediaForeground} fill={palette.mediaForeground} strokeWidth={2} accessible={false} /></View></View>}
        <View pointerEvents="none" style={styles.filenameBar}><Text dynamicTypeRamp="caption1" style={styles.filenameLabel} numberOfLines={1}>{attachment.asset?.filename ?? `附件 ${attachment.attachment_id}`}</Text></View>
      </Pressable>
      {selected && <Pressable onPress={onRemove} accessibilityRole="button" accessibilityLabel={`删除${attachment.asset?.filename ?? '附件'}`} style={({ pressed }) => [styles.removeButton, pressed && styles.pressedDim]}><View style={styles.removeBadge}><Trash2 size={17} color={palette.mediaForeground} strokeWidth={2} accessible={false} /></View></Pressable>}
      {mediaType === 'video' && downloadUrl && <VideoView player={player} style={styles.hiddenVideo} />}
    </View>
  );
}

function mediaTypeFor(contentType: string, filename: string): 'image' | 'video' | 'audio' {
  const type = contentType.split(';', 1)[0].toLowerCase();
  if (type.startsWith('image/')) return 'image';
  if (type.startsWith('video/')) return 'video';
  if (type.startsWith('audio/')) return 'audio';
  const extension = filename.split('.').pop()?.toLowerCase();
  if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'heic', 'heif', 'bmp', 'avif'].includes(extension ?? '')) return 'image';
  if (['mp4', 'mov', 'm4v', 'webm', 'mkv', 'avi', '3gp'].includes(extension ?? '')) return 'video';
  return 'audio';
}

function contentTypeFor(contentType: string | null | undefined, filename: string): string {
  if (contentType && contentType !== 'application/octet-stream') return contentType.split(';', 1)[0];
  const extension = filename.split('.').pop()?.toLowerCase();
  const known: Record<string, string> = {
    jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif',
    mp4: 'video/mp4', mov: 'video/quicktime', m4v: 'video/x-m4v', webm: 'video/webm', mkv: 'video/x-matroska', avi: 'video/x-msvideo',
    mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', flac: 'audio/flac', ogg: 'audio/ogg', opus: 'audio/opus',
  };
  return known[extension ?? ''] ?? 'application/octet-stream';
}

function createClientFileId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, character => {
    const random = Math.floor(Math.random() * 16);
    const value = character === 'x' ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
}

/** Photos, videos and files attached to a recording session, shown on the recorder's 图片 page. */
export function RecordingAttachments({ sessionId }: { sessionId: string | null }) {
  const styles = useStyles();
  const palette = usePalette();
  const { width, fontScale } = useWindowDimensions();
  const [gridWidth, setGridWidth] = useState(() => Math.min(Math.max(width - 40, 0), 640));
  const columns = fontScale >= 2 || gridWidth < 300 ? 1 : fontScale >= 1.5 ? 2 : 3;
  const tileWidth = (gridWidth - (columns - 1) * 10) / columns;
  const addIconSize = 44 * Math.max(1, fontScale);
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [attachments, setAttachments] = useState<RecordingAttachment[]>([]);
  const [removedAttachmentIds, setRemovedAttachmentIds] = useState<number[]>([]);
  const [loadingAttachments, setLoadingAttachments] = useState(Boolean(sessionId));
  const [saving, setSaving] = useState(false);
  const [selectedMediaId, setSelectedMediaId] = useState<string | null>(null);
  const [playingVideo, setPlayingVideo] = useState<RecordingAttachment | null>(null);
  const visibleAttachments = attachments.filter(item => !removedAttachmentIds.includes(item.attachment_id));
  const hasChanges = media.length > 0 || removedAttachmentIds.length > 0;
  // 已上传的素材直接显示在网格里，这里只说明还没上传的改动。
  const pendingSummary = [
    media.length > 0 ? `待上传 ${media.length} 项` : null,
    removedAttachmentIds.length > 0 ? `待删除 ${removedAttachmentIds.length} 项` : null,
  ].filter(Boolean).join(' · ');
  // The button names what pressing it does: removals alone are not an upload.
  const saveLabels = media.length === 0
    ? { idle: '删除', busy: '正在删除…' }
    : removedAttachmentIds.length === 0
      ? { idle: '上传', busy: '正在上传…' }
      : { idle: '保存更改', busy: '正在保存…' };

  useEffect(() => {
    if (!sessionId) return;
    let active = true;
    getRecordingAttachments(sessionId)
      .then(items => { if (active) { setAttachments(items); setLoadingAttachments(false); } })
      .catch(() => { if (active) redirectToError(); })
      .finally(() => { if (active) setLoadingAttachments(false); });
    return () => { active = false; };
  }, [sessionId]);

  const addMedia = async () => {
    setSelectedMediaId(null);
    if (media.length + attachments.length - removedAttachmentIds.length >= 9) {
      Alert.alert('已达到上限', '最多可添加 9 项附件。');
      return;
    }
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('需要访问权限', '请允许访问照片图库后添加素材。');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      allowsMultipleSelection: true,
      selectionLimit: 9 - media.length,
      quality: 1,
    });
    if (!result.canceled) {
      setMedia(current => [
        ...current,
        ...result.assets.slice(0, Math.max(0, 9 - current.length - attachments.length + removedAttachmentIds.length)).map(asset => {
          const fileName = asset.fileName ?? `附件-${Date.now()}`;
          const contentType = contentTypeFor(asset.mimeType, fileName);
          return { ...asset, localId: createClientFileId(), contentType, mediaType: mediaTypeFor(contentType, fileName) };
        }),
      ]);
    }
  };

  const saveAttachments = async () => {
    if (!sessionId) {
      Alert.alert('无法上传', '这段录音没有关联录音会话，暂时不能上传附件。');
      return;
    }
    if (saving) return;
    setSaving(true);
    try {
      if (media.length > 0) {
        const localFiles = media.map(item => {
          const file = new File(item.uri);
          if (!file.exists || file.size <= 0) throw new Error(`无法读取文件：${item.fileName ?? '未命名附件'}`);
          const filename = item.fileName || file.name || `attachment-${Date.now()}`;
          const contentType = contentTypeFor(item.contentType || item.mimeType, filename);
          return { item, file, filename, contentType, mediaType: mediaTypeFor(contentType, filename) };
        });
        const requestItems: AttachmentUploadAuthorizationItem[] = await Promise.all(localFiles.map(async ({ item, file, filename, contentType, mediaType }) => ({
          client_file_id: item.localId,
          filename,
          media_type: mediaType,
          content_type: contentType,
          size_bytes: file.size,
          sha256: await sha256File(file),
        })));
        const authorizationResponse = await requestAttachmentUploadAuthorizations(sessionId, requestItems);
        const authorizationById = new Map(authorizationResponse.items.map(item => [item.client_file_id, item]));
        const completedItems: { client_file_id: string; asset_id: number }[] = [];
        for (const localFile of localFiles) {
          const authorization = authorizationById.get(localFile.item.localId);
          if (!authorization || !authorization.asset_id) {
            throw new Error(`服务器未返回 ${localFile.filename} 的有效附件授权结果。`);
          }
          if (authorization.status === 'upload_required') {
            const { bucket, object_key, authorization: sts } = authorization;
            if (sts?.type !== 'sts' || !bucket || !object_key) {
              throw new Error(`服务器未返回 ${localFile.filename} 的有效 OSS 上传凭据。`);
            }
            await uploadFileToOss(localFile.file, { bucket, object_key, authorization: sts }, localFile.contentType, localFile.filename);
          } else if (authorization.status !== 'reused') {
            throw new Error(`服务器返回了无法处理的授权状态：${authorization.status}`);
          }
          completedItems.push({ client_file_id: localFile.item.localId, asset_id: authorization.asset_id });
        }
        await completeAndAttachRecordingAssets(sessionId, completedItems);
      }

      for (const attachmentId of removedAttachmentIds) {
        await deleteRecordingAttachment(sessionId, attachmentId);
      }
      const latest = await getRecordingAttachments(sessionId);
      setAttachments(latest);
      setRemovedAttachmentIds([]);
      setMedia([]);
      Alert.alert('保存成功', '附件已同步到录音会话。');
    } catch {
      redirectToError();
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.fill}>
      {loadingAttachments ? <ScreenLoading label="正在加载附件" /> : <ScrollView
        onLayout={event => setGridWidth(event.nativeEvent.layout.width)}
        style={styles.fill}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {hasChanges && (
          <View style={styles.summary}>
            <Text dynamicTypeRamp="caption1" style={styles.mutedCaption}>{pendingSummary}</Text>
          </View>
        )}

        {media.length === 0 && visibleAttachments.length === 0 ? (
          <ContentSurface style={styles.emptyCard}>
            <Pressable
              onPress={addMedia}
              accessibilityRole="button"
              accessibilityLabel="添加照片或视频"
              style={({ pressed }) => [styles.emptyAddMedia, pressed && styles.pressedDim]}
            >
              <View style={styles.emptyIcon}>
                <Images size={27} color={palette.foreground} strokeWidth={2} accessible={false} />
                <View style={styles.emptyIconBadge}><Plus size={14} color={palette.primaryForeground} strokeWidth={2.5} accessible={false} /></View>
              </View>
              <Text dynamicTypeRamp="headline" style={styles.emptyTitle}>点击添加照片或视频</Text>
            </Pressable>
            <View style={styles.emptyHint}>
              <ShieldCheck size={15} color={palette.placeholder} strokeWidth={2} accessible={false} />
              <Text dynamicTypeRamp="footnote" style={styles.emptyHintLabel}>最多可添加 9 项 · 支持图片和视频</Text>
            </View>
          </ContentSurface>
        ) : (
          <View style={styles.grid}>
            {visibleAttachments.map(item => (
              <UploadedAttachmentTile
                key={`attachment-${item.attachment_id}`}
                attachment={item}
                width={tileWidth}
                selected={selectedMediaId === `attachment-${item.attachment_id}`}
                onSelect={() => setSelectedMediaId(current => current === `attachment-${item.attachment_id}` ? null : `attachment-${item.attachment_id}`)}
                onPlayVideo={() => setPlayingVideo(item)}
                onRemove={() => {
                  setRemovedAttachmentIds(current => [...current, item.attachment_id]);
                  setSelectedMediaId(null);
                }}
              />
            ))}
            {media.map(item => (
              <View key={item.localId} style={[styles.tile, { width: tileWidth }]}>
                <Pressable
                  onPress={() => setSelectedMediaId(current => current === item.localId ? null : item.localId)}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.mediaType === 'video' ? '视频' : item.mediaType === 'audio' ? '音频' : '照片'}：${item.fileName ?? '未命名'}`}
                  accessibilityHint="点击显示或隐藏删除按钮"
                  accessibilityState={{ selected: selectedMediaId === item.localId }}
                  style={({ pressed }) => [styles.fill, pressed && styles.pressedDim]}
                >
                  {item.mediaType === 'image' ? (
                    <Image source={{ uri: item.uri }} style={styles.fullSize} contentFit="cover" />
                  ) : (
                    <View style={styles.tileIcon}>
                      {item.mediaType === 'video'
                        ? <Video size={38} color={palette.subtleForeground} strokeWidth={2} accessible={false} />
                        : <Music size={38} color={palette.subtleForeground} strokeWidth={2} accessible={false} />}
                    </View>
                  )}
                  {(item.mediaType === 'video' || item.mediaType === 'audio') && (
                    <View pointerEvents="none" style={styles.playOverlay}>
                      <View style={styles.playBadge}>
                        {item.mediaType === 'video'
                          ? <Play size={18} color={palette.mediaForeground} fill={palette.mediaForeground} strokeWidth={2} accessible={false} />
                          : <Music size={18} color={palette.mediaForeground} strokeWidth={2} accessible={false} />}
                      </View>
                    </View>
                  )}
                  <View pointerEvents="none" style={styles.filenameBar}><Text dynamicTypeRamp="caption1" style={styles.filenameLabel} numberOfLines={1}>{item.fileName ?? '附件'}</Text></View>
                </Pressable>
                {selectedMediaId === item.localId && (
                  <Pressable
                    onPress={() => {
                      setMedia(current => current.filter(entry => entry.localId !== item.localId));
                      setSelectedMediaId(null);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`删除附件：${item.fileName ?? '未命名'}`}
                    style={({ pressed }) => [styles.removeButton, pressed && styles.pressedDim]}
                  >
                    <View style={styles.removeBadge}>
                      <Trash2 size={17} color={palette.mediaForeground} strokeWidth={2} accessible={false} />
                    </View>
                  </Pressable>
                )}
              </View>
            ))}
            {media.length + visibleAttachments.length < 9 && <View style={[styles.addTile, { width: tileWidth }]}><Pressable onPress={addMedia} accessibilityRole="button" accessibilityLabel="添加照片或视频" style={({ pressed }) => [styles.addMediaButton, pressed && styles.pressedDim]}><View style={[styles.addIcon, { width: addIconSize, height: addIconSize, borderRadius: addIconSize / 2 }]}><Plus size={Math.round(21 * Math.max(1, fontScale))} color={palette.subtleForeground} strokeWidth={2} accessible={false} /></View><Text dynamicTypeRamp="caption1" style={styles.addMediaLabel}>添加照片/视频</Text></Pressable></View>}
          </View>
        )}
      </ScrollView>}

      {hasChanges && (
        <DarkButton
          size="large"
          label={saving ? saveLabels.busy : saveLabels.idle}
          loading={saving}
          disabled={loadingAttachments}
          onPress={saveAttachments}
          style={styles.uploadButton}
        />
      )}

      <AppModal
        visible={Boolean(playingVideo)}
        onClose={() => setPlayingVideo(null)}
        size="lg"
        variant="media"
        closeLabel="关闭视频"
        dismissOnBackdropPress
      >
        {playingVideo?.asset?.download_url && <AttachmentVideoPlayer key={playingVideo.attachment_id} uri={playingVideo.asset.download_url} />}
      </AppModal>
    </View>
  );
}

function AttachmentVideoPlayer({ uri }: { uri: string }) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const maxVideoHeight = Math.max(180, height - insets.top - insets.bottom - 104);
  const player = useVideoPlayer(uri, instance => { instance.play(); });
  return <VideoView player={player} style={[styles.videoPlayer, { maxHeight: maxVideoHeight }]} contentFit="contain" fullscreenOptions={{ enable: true }} />;
}

const useStyles = createStyles(palette => ({
  fill: { flex: 1 },
  fullSize: { width: '100%', height: '100%' },
  pressedDim: { opacity: DIMMED_OPACITY },
  scrollContent: { flexGrow: 1, paddingTop: 8, paddingBottom: 20 },
  uploadButton: { flexShrink: 0, marginTop: 8 },
  summary: { marginBottom: 16, alignItems: 'flex-end' },
  mutedCaption: { ...Typography.caption1, color: palette.mutedForeground },
  emptyCard: { alignItems: 'center', borderRadius: 28, paddingHorizontal: 20, paddingVertical: 36 },
  emptyAddMedia: { alignItems: 'center' },
  emptyIcon: { marginBottom: 16, height: 64, width: 64, alignItems: 'center', justifyContent: 'center', borderRadius: 32, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.muted },
  emptyIconBadge: { position: 'absolute', right: -2, top: -2, height: 20, width: 20, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: palette.primary },
  emptyTitle: { ...Typography.headline, marginTop: 4, color: palette.foreground },
  emptyHint: { marginTop: 20, flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%' },
  emptyHintLabel: { ...Typography.footnote, color: palette.mutedForeground, flexShrink: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { aspectRatio: 1, overflow: 'hidden', borderRadius: 12, backgroundColor: palette.muted },
  tileIcon: { width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' },
  playOverlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  playBadge: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 9999, backgroundColor: 'rgba(0,0,0,0.6)' },
  filenameBar: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(0,0,0,0.8)', paddingHorizontal: 6, paddingVertical: 4 },
  filenameLabel: { ...Typography.caption1, color: palette.mediaForeground },
  removeButton: { position: 'absolute', right: 0, top: 0, width: 44, height: 44, zIndex: 1, alignItems: 'center', justifyContent: 'center' },
  removeBadge: { width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(0,0,0,0.7)', alignItems: 'center', justifyContent: 'center' },
  hiddenVideo: { position: 'absolute', width: 1, height: 1, opacity: 0 },
  addTile: { aspectRatio: 1, gap: 6 },
  addMediaButton: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: palette.surface },
  addIcon: { backgroundColor: palette.muted, alignItems: 'center', justifyContent: 'center' },
  addMediaLabel: { ...Typography.caption1Emphasized, marginTop: 6, color: palette.mutedForeground },
  videoPlayer: { width: '100%', aspectRatio: 16 / 9, borderRadius: 16, overflow: 'hidden' },
}));
