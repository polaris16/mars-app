import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { BottomSheet, BottomSheetForm, BottomSheetScrollView } from '@/components/ui/common/bottom-sheet';
import { DarkButton } from '@/components/ui/common/dark-button';
import { Button, ButtonSpinner, ButtonText } from '@/components/ui/gluestack/button';
import { Input, InputField } from '@/components/ui/gluestack/input';
import { createStyles } from '@/hooks/use-theme';
import { Typography } from '@/constants/typography';
import { getContactLabel, normalizeContactPhone, type ContactDirectory, type ContactRequestItem } from '@/services/contacts';
import type { ContactSearchResult } from '@/services/contacts-api';
import { redirectToError } from '@/utils/redirect-to-error';

export type ContactsPanel =
  | { kind: 'add' | 'requests' }
  ;

type ContactsSheetProps = {
  visible: boolean;
  panel: ContactsPanel;
  directory: ContactDirectory;
  onClose: () => void;
  onSearch: (phone: string) => Promise<ContactSearchResult[]>;
  onSendRequest: (user: ContactSearchResult, message: string) => Promise<void>;
  onResolveRequest: (request: ContactRequestItem, action: 'accept' | 'reject') => Promise<void>;
  requests: ContactRequestItem[];
  busy: boolean;
  resolving: { id: string; action: 'accept' | 'reject' } | null;
  saveError: string;
};

export function ContactsSheet({ visible, panel, directory, onClose, onSearch, onSendRequest, onResolveRequest, requests, busy, resolving, saveError }: ContactsSheetProps) {
  const styles = useStyles();
  const titles = { add: '添加联系人', requests: '新的朋友' };
  const [formDirty, setFormDirty] = useState(false);

  return (
    <BottomSheet
      visible={visible}
      title={titles[panel.kind]}
      onClose={onClose}
      dismissOnBackdropPress
      hasUnsavedChanges={panel.kind === 'add' && formDirty}
      avoidKeyboard={panel.kind === 'add'}
      expanded={panel.kind === 'requests'}
      sheetStyle={styles.contactsSheet}
    >
      {panel.kind === 'add' ? (
        <ContactForm onSearch={onSearch} onSendRequest={onSendRequest} onDirtyChange={setFormDirty} busy={busy} saveError={saveError} />
      ) : (
        <BottomSheetScrollView contentContainerStyle={styles.body}>
          {saveError ? <Text accessibilityLiveRegion="polite" dynamicTypeRamp="subheadline" style={styles.error}>{saveError}</Text> : null}
          {panel.kind === 'requests' && (
            requests.length === 0
              ? <Text dynamicTypeRamp="subheadline" style={styles.note}>暂无好友申请</Text>
              : requests.map(request => {
                const label = getContactLabel(request);
                const rejecting = resolving?.id === request.id && resolving.action === 'reject';
                return (
                  <View key={request.id} style={styles.request}>
                    <View style={styles.requestInfo}>
                      <Text dynamicTypeRamp="headline" style={styles.name}>{label}</Text>
                      <Text dynamicTypeRamp="subheadline" style={styles.note}>{request.note || '请求添加你为好友'}</Text>
                    </View>
                    <Button
                      action="secondary"
                      size="md"
                      isDisabled={busy}
                      isLoading={rejecting}
                      onPress={() => void onResolveRequest(request, 'reject')}
                      accessibilityLabel={`拒绝 ${label}`}
                      style={styles.reject}
                    >
                      {rejecting ? <ButtonSpinner /> : <ButtonText>拒绝</ButtonText>}
                    </Button>
                    <DarkButton label="接受" accessibilityLabel={`接受 ${label}`} disabled={busy} loading={resolving?.id === request.id && resolving.action === 'accept'} onPress={() => void onResolveRequest(request, 'accept')} />
                  </View>
                );
              })
          )}
        </BottomSheetScrollView>
      )}
    </BottomSheet>
  );
}

function ContactForm({ onSearch, onSendRequest, onDirtyChange, busy, saveError }: {
  onSearch: (phone: string) => Promise<ContactSearchResult[]>;
  onSendRequest: (user: ContactSearchResult, message: string) => Promise<void>;
  /** Tells the sheet whether closing now would lose what was typed. */
  onDirtyChange: (dirty: boolean) => void;
  busy: boolean;
  saveError: string;
}) {
  const styles = useStyles();
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [hasBlurred, setHasBlurred] = useState(false);
  const [results, setResults] = useState<ContactSearchResult[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [sendingId, setSendingId] = useState<number | null>(null);
  const normalizedPhone = normalizeContactPhone(phone);
  const phoneInvalid = Boolean(hasBlurred && phone.trim() && !normalizedPhone);
  // Once the request has gone out, what is left in the fields is no longer waiting to be sent.
  const dirty = Boolean(phone.trim() || message.trim()) && !saveError.includes('已发送');

  useEffect(() => {
    onDirtyChange(dirty);
    return () => onDirtyChange(false);
  }, [dirty, onDirtyChange]);

  const search = async () => {
    if (!normalizedPhone || searching) return;
    setSearching(true);
    setResults(null);
    try {
      setResults(await onSearch(normalizedPhone));
    } catch {
      redirectToError();
    } finally {
      setSearching(false);
    }
  };

  return (
    <BottomSheetForm
      submitLabel={results ? '重新搜索' : '搜索用户'}
      submitDisabled={!normalizedPhone || busy}
      loading={searching}
      onSubmit={() => { void search(); }}
    >
      {saveError ? <Text accessibilityLiveRegion="polite" dynamicTypeRamp="subheadline" style={styles.success}>{saveError}</Text> : null}
      <Input variant="surface" isInvalid={phoneInvalid} style={styles.input}>
        <InputField
          value={phone}
          onChangeText={value => { setPhone(value); setResults(null); }}
          onBlur={() => setHasBlurred(true)}
          accessibilityLabel="手机号"
          placeholder="手机号"
          keyboardType="phone-pad"
          autoComplete="tel"
        />
      </Input>
      {phoneInvalid ? (
        <Text accessibilityLiveRegion="polite" dynamicTypeRamp="subheadline" style={styles.error}>请输入有效的手机号。</Text>
      ) : null}
      {results?.length === 0 ? <Text dynamicTypeRamp="subheadline" style={styles.note}>没有找到该手机号对应的用户。</Text> : null}
      {results?.map(user => (
        <View key={user.user_id} style={styles.result}>
          <View style={styles.requestInfo}><Text dynamicTypeRamp="headline" style={styles.name}>{user.display_name || `用户 ${user.user_id}`}</Text><Text dynamicTypeRamp="subheadline" style={styles.note}>手机号匹配</Text></View>
          <DarkButton
            label="添加"
            accessibilityLabel={`添加 ${user.display_name || user.user_id}`}
            disabled={busy}
            loading={sendingId === user.user_id}
            onPress={async () => { setSendingId(user.user_id); try { await onSendRequest(user, message.trim()); } finally { setSendingId(null); } }}
          />
        </View>
      ))}
      {results && results.length > 0 ? (
        <Input variant="surface" style={styles.input}>
          <InputField
            value={message}
            onChangeText={setMessage}
            accessibilityLabel="好友申请留言（选填）"
            placeholder="申请留言（选填）"
            maxLength={120}
          />
        </Input>
      ) : null}
    </BottomSheetForm>
  );
}

const useStyles = createStyles(palette => ({
  body: { gap: 12, paddingBottom: 4 },
  request: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 18, backgroundColor: palette.surface },
  requestInfo: { flex: 1, minWidth: 0 },
  name: { ...Typography.headline, color: palette.foreground },
  note: { ...Typography.subhead, color: palette.mutedForeground },
  error: { ...Typography.subhead, color: palette.destructive },
  success: { ...Typography.subhead, color: palette.success },
  reject: { minWidth: 54 },
  result: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 18, backgroundColor: palette.surface },
  input: { paddingInline: 14 },
  contactsSheet: { backgroundColor: palette.screen },
}));
