import { ChevronRight, CircleX, Mic, Phone, Plus, Search, UserPlus, Users } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Keyboard, Pressable, StyleSheet, Text, View, useWindowDimensions, type TextInputInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ContactsSheet, type ContactsPanel } from '@/components/contacts/contacts-sheet';
import { ContentPressable, ContentSurface } from '@/components/ui/common/content-surface';
import { DarkButton } from '@/components/ui/common/dark-button';
import { GlassBackToolbar } from '@/components/ui/common/glass-back-toolbar';
import { ScreenLoading } from '@/components/ui/common/screen-loading';
import { GlassPressable, GlassScreen } from '@/components/ui/common/glass-surface';
import { Avatar, AvatarFallbackText } from '@/components/ui/gluestack/avatar';
import { Input, InputField } from '@/components/ui/gluestack/input';
import { createStyles, usePalette } from '@/hooks/use-theme';
import { DIMMED_OPACITY } from '@/constants/interaction';
import { Typography } from '@/constants/typography';
import { mapApiContact, mapContactRequest } from '@/features/contacts/map-directory';
import { getContactLabel, organizeContacts, type Contact, type ContactDirectory, type ContactRequestItem } from '@/services/contacts';
import { fetchContacts, fetchIncomingRequests, resolveContactRequest, searchContacts, sendContactRequest, type ContactSearchResult } from '@/services/contacts-api';
import { useAuth } from '@/store/AuthContext';
import { redirectToError } from '@/utils/redirect-to-error';

type DirectoryRow =
  | { kind: 'heading'; key: string; title: string }
  | { kind: 'entry'; key: string; contact: Contact; first: boolean; last: boolean };

function buildRows(results: ReturnType<typeof organizeContacts>, searching: boolean) {
  const rows: DirectoryRow[] = [];
  const headings: number[] = [];

  const addSection = (key: string, title: string, contacts: Contact[]) => {
    if (!contacts.length) return;
    headings.push(rows.length);
    rows.push({ kind: 'heading', key, title });
    contacts.forEach((contact, index) => {
      rows.push({ kind: 'entry', key: `${key}-${contact.id}`, contact, first: index === 0, last: index === contacts.length - 1 });
    });
  };

  if (searching) {
    addSection('results', '联系人', results.contacts);
  } else {
    results.sections.forEach(({ letter, contacts }) => {
      addSection(letter, letter, contacts);
    });
  }

  return { rows, headings };
}

export default function ContactsScreen() {
  const { user } = useAuth();
  const accountId = user ? `user-${user.id}` : 'guest';
  return <ContactDirectoryScreen key={accountId} accountId={accountId} />;
}

function ContactDirectoryScreen({ accountId }: { accountId: string }) {
  const styles = useStyles();
  const palette = usePalette();
  const router = useRouter();
  const { fontScale } = useWindowDimensions();
  const [directory, setDirectory] = useState<ContactDirectory | null>(null);
  const [requests, setRequests] = useState<ContactRequestItem[]>([]);
  const [query, setQuery] = useState('');
  const [showDictationHint, setShowDictationHint] = useState(false);
  const [sheet, setSheet] = useState<{ panel: ContactsPanel; visible: boolean } | null>(null);
  const [saveError, setSaveError] = useState('');
  const [busy, setBusy] = useState(false);
  const [resolving, setResolving] = useState<{ id: string; action: 'accept' | 'reject' } | null>(null);
  const searchRef = useRef<TextInputInstance>(null);
  const listRef = useRef<FlatList<DirectoryRow>>(null);
  const searching = query.trim().length > 0;

  const loadDirectory = useCallback(async () => {
    const [apiContacts, apiRequests] = await Promise.all([fetchContacts(), fetchIncomingRequests()]);
    const contacts = apiContacts.map(mapApiContact);
    const mappedRequests = apiRequests.map(mapContactRequest);
    return { directory: { version: 1 as const, contacts, requests: mappedRequests }, requests: mappedRequests };
  }, []);

  useEffect(() => {
    let active = true;
    void loadDirectory().then(loaded => {
      if (!active) return;
      setDirectory(loaded.directory);
      setRequests(loaded.requests);
    }).catch(() => {
      if (active) redirectToError();
    });
    return () => { active = false; };
  }, [loadDirectory, accountId]);

  const list = useMemo(() => (
    directory ? buildRows(organizeContacts(directory, query), searching) : null
  ), [directory, query, searching]);
  const entryHeight = Math.max(64, Math.ceil(46 * fontScale) + 16);
  const headingHeight = Math.max(40, Math.ceil(22 * fontScale) + 12);
  const itemLayout = useMemo(() => {
    let offset = 0;
    return list?.rows.map((row, index) => {
      const length = row.kind === 'heading' ? headingHeight : entryHeight;
      const layout = { length, offset, index };
      offset += length;
      return layout;
    }) ?? [];
  }, [entryHeight, headingHeight, list]);

  const openPanel = (next: ContactsPanel) => {
    Keyboard.dismiss();
    setSaveError('');
    setSheet({ panel: next, visible: true });
  };

  const closePanel = () => {
    Keyboard.dismiss();
    setSheet(current => current && { ...current, visible: false });
  };

  const changeQuery = (value: string) => {
    setQuery(value);
    setShowDictationHint(false);
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  };

  const searchUsers = async (phone: string) => {
    setSaveError('');
    return searchContacts(phone);
  };

  const addContact = async (target: ContactSearchResult, message: string) => {
    setBusy(true);
    setSaveError('');
    try {
      await sendContactRequest(target.user_id, message);
      setSaveError('好友申请已发送。');
    } catch {
      redirectToError();
    } finally {
      setBusy(false);
    }
  };

  const resolveRequest = async (request: ContactRequestItem, action: 'accept' | 'reject') => {
    setBusy(true);
    setResolving({ id: request.id, action });
    setSaveError('');
    try {
      await resolveContactRequest(request.requestId, action);
      const loaded = await loadDirectory();
      setDirectory(loaded.directory);
      setRequests(loaded.requests);
    } catch {
      redirectToError();
    } finally {
      setBusy(false);
      setResolving(null);
    }
  };

  return (
    <GlassScreen>
      <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={styles.fill}>
        <View style={styles.container}>
          <View style={styles.header}>
            <GlassBackToolbar title="" onBack={() => router.canGoBack() ? router.back() : router.replace('/(tabs)/profile')} />
            <GlassPressable accessibilityLabel="添加联系人" disabled={!directory} onPress={() => openPanel({ kind: 'add' })} surfaceStyle={styles.addButton}>
              <Plus size={24} color={directory ? palette.foreground : palette.disabledForeground} strokeWidth={2} accessible={false} />
            </GlassPressable>
          </View>

          <View style={styles.searchArea}>
            <Input variant="surface" style={styles.search}>
              <Search size={21} color={palette.mutedForeground} strokeWidth={2} accessible={false} />
              <InputField
                ref={input => { searchRef.current = input as unknown as TextInputInstance | null; }}
                value={query}
                onChangeText={changeQuery}
                onBlur={() => setShowDictationHint(false)}
                onSubmitEditing={Keyboard.dismiss}
                accessibilityLabel="搜索联系人"
                placeholder="搜索联系人"
                returnKeyType="search"
                autoCapitalize="none"
                autoCorrect={false}
              />
              {query ? (
                <Pressable accessibilityRole="button" accessibilityLabel="清除搜索" onPress={() => changeQuery('')} style={({ pressed }) => [styles.searchAction, pressed && styles.pressed]}>
                  <CircleX size={20} color={palette.mutedForeground} strokeWidth={2} accessible={false} />
                </Pressable>
              ) : (
                <Pressable accessibilityRole="button" accessibilityLabel="使用键盘语音搜索" onPress={() => { searchRef.current?.focus(); setShowDictationHint(true); }} style={({ pressed }) => [styles.searchAction, pressed && styles.pressed]}>
                  <Mic size={21} color={palette.mutedForeground} strokeWidth={2} accessible={false} />
                </Pressable>
              )}
            </Input>
            {showDictationHint && <Text accessibilityLiveRegion="polite" dynamicTypeRamp="footnote" style={styles.hint}>可使用键盘上的麦克风，输入姓名或手机号。</Text>}
          </View>

          {directory && !searching && (
            <ContentPressable style={styles.requestsOuter} surfaceStyle={styles.requests} accessibilityLabel={`新的朋友，${requests.length} 条好友申请`} onPress={() => openPanel({ kind: 'requests' })}>
              <View style={styles.requestIcon}>
                <UserPlus size={22} color={palette.accent} strokeWidth={2} accessible={false} />
              </View>
              <View style={styles.rowText}>
                <Text dynamicTypeRamp="headline" style={styles.name}>新的朋友</Text>
                <Text dynamicTypeRamp="subheadline" style={styles.note}>查看好友申请</Text>
              </View>
              {requests.length > 0 && (
                <View style={styles.badge}><Text dynamicTypeRamp="caption1" style={styles.badgeLabel}>{requests.length}</Text></View>
              )}
              <ChevronRight size={17} color={palette.mutedForeground} strokeWidth={2} accessible={false} />
            </ContentPressable>
          )}

          {directory && list ? (
            <FlatList
              ref={listRef}
              style={styles.fill}
              data={list.rows}
              keyExtractor={item => item.key}
              getItemLayout={(_, index) => itemLayout[index]}
              stickyHeaderIndices={list.headings}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              renderItem={({ item }) => item.kind === 'heading' ? (
                <View style={[styles.sectionHeading, { height: headingHeight }]}>
                  <Text accessibilityRole="header" dynamicTypeRamp="footnote" style={styles.sectionLabel}>{item.title}</Text>
                </View>
              ) : (
                <DirectoryEntry row={item} height={entryHeight} onPress={() => openPanel({ kind: 'requests' })} />
              )}
              ListEmptyComponent={(
                <ContentSurface style={styles.empty}>
                  {searching
                    ? <Search size={30} color={palette.accent} strokeWidth={2} accessible={false} />
                    : <Users size={30} color={palette.accent} strokeWidth={2} accessible={false} />}
                  <Text dynamicTypeRamp="headline" style={styles.name}>{searching ? '没有找到匹配的结果' : '还没有联系人'}</Text>
                  <Text dynamicTypeRamp="subheadline" style={styles.emptyNote}>{searching ? '试试其他姓名、手机号、备注或拼音。' : '添加联系人后，就可以在这里查找。'}</Text>
                  {!searching && (
                    <DarkButton label="添加联系人" onPress={() => openPanel({ kind: 'add' })} />
                  )}
                </ContentSurface>
              )}
              ListFooterComponent={searching ? undefined : (
                <Text dynamicTypeRamp="footnote" style={styles.footer}>
                  {directory.contacts.length} 位联系人
                </Text>
              )}
            />
          ) : (
            <ScreenLoading label="正在加载联系人" />
          )}
        </View>

        {directory && sheet && (
          <ContactsSheet
            visible={sheet.visible}
            panel={sheet.panel}
            directory={directory}
            onClose={closePanel}
            onSearch={searchUsers}
            onSendRequest={addContact}
            onResolveRequest={resolveRequest}
            requests={requests}
            busy={busy}
            resolving={resolving}
            saveError={saveError}
          />
        )}
      </SafeAreaView>
    </GlassScreen>
  );
}

function DirectoryEntry({ row, height, onPress }: { row: Extract<DirectoryRow, { kind: 'entry' }>; height: number; onPress: () => void }) {
  const styles = useStyles();
  const palette = usePalette();
  const { name, note, tag } = row.contact;
  const label = getContactLabel(row.contact);
  const avatar = name ? Array.from(name.trim())[0]?.toUpperCase() : undefined;
  const { fontScale } = useWindowDimensions();
  const avatarScale = Math.max(1, fontScale);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={note ? `${label}，${note}` : label}
      onPress={onPress}
      style={({ pressed }) => [styles.entry, { height }, row.first && styles.entryFirst, row.last ? styles.entryLast : styles.entryDivider, pressed && styles.entryPressed]}
    >
      <Avatar style={[styles.avatar, { width: 42 * avatarScale, height: 42 * avatarScale, borderRadius: 15 * avatarScale }]} accessible={false}>
        {avatar
          ? <AvatarFallbackText dynamicTypeRamp="headline" style={styles.avatarLabel}>{avatar}</AvatarFallbackText>
          : <Phone size={Math.round(19 * avatarScale)} color={palette.accent} strokeWidth={2} accessible={false} />}
      </Avatar>
      <View style={styles.rowText}>
        <Text numberOfLines={1} dynamicTypeRamp="headline" style={styles.name}>{label}</Text>
        <Text numberOfLines={1} dynamicTypeRamp="subheadline" style={styles.note}>{note || tag || '好友'}</Text>
      </View>
      <ChevronRight size={16} color={palette.mutedForeground} strokeWidth={2} accessible={false} />
    </Pressable>
  );
}

const useStyles = createStyles(palette => ({
  fill: { flex: 1 },
  container: { flex: 1, alignSelf: 'center', width: '100%', maxWidth: 680, paddingHorizontal: 16 },
  header: { minHeight: 64, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  addButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  searchArea: { marginTop: 6, marginBottom: 12, gap: 6 },
  search: { borderRadius: 18, gap: 10, paddingLeft: 14, paddingRight: 4 },
  searchAction: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: DIMMED_OPACITY },
  hint: { ...Typography.footnote, color: palette.mutedForeground, paddingHorizontal: 6 },
  requestsOuter: { marginBottom: 8 },
  requests: { minHeight: 66, borderRadius: 20, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, gap: 11 },
  requestIcon: { width: 42, height: 42, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.accentSubtle },
  badge: { minWidth: 21, minHeight: 21, borderRadius: 12, paddingHorizontal: 5, backgroundColor: palette.destructive, alignItems: 'center', justifyContent: 'center' },
  badgeLabel: { ...Typography.caption1Emphasized, color: palette.primaryForeground },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 8, backgroundColor: palette.screen },
  sectionLabel: { ...Typography.footnoteEmphasized, color: palette.subtleForeground },
  entry: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 10, backgroundColor: palette.surface },
  entryFirst: { borderTopLeftRadius: 18, borderTopRightRadius: 18 },
  entryLast: { borderBottomLeftRadius: 18, borderBottomRightRadius: 18 },
  entryDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.border },
  entryPressed: { backgroundColor: palette.fill },
  avatar: { alignItems: 'center', justifyContent: 'center', backgroundColor: palette.accentSubtle },
  avatarLabel: { ...Typography.headline, color: palette.foreground },
  rowText: { flex: 1, minWidth: 0, gap: 3 },
  name: { ...Typography.headline, color: palette.foreground },
  note: { ...Typography.subhead, color: palette.mutedForeground },
  footer: { ...Typography.footnote, color: palette.mutedForeground, textAlign: 'center', paddingVertical: 22 },
  empty: { marginTop: 8, padding: 20, alignItems: 'center', gap: 10 },
  emptyNote: { ...Typography.subhead, color: palette.mutedForeground, textAlign: 'center' },
}));
