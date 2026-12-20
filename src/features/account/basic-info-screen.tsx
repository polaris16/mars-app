import { createStyles, usePalette } from '@/hooks/use-theme';
import { DIMMED_OPACITY } from '@/constants/interaction';
import { Typography } from '@/constants/typography';
import { GlassScreen } from '@/components/ui/common/glass-surface';
import { ContentSurface } from '@/components/ui/common/content-surface';
import { DarkButton } from '@/components/ui/common/dark-button';
import { Avatar, AvatarBadge, AvatarImage } from '@/components/ui/gluestack/avatar';
import { Input, InputField } from '@/components/ui/gluestack/input';
import { Radio, RadioGroup, RadioLabel } from '@/components/ui/gluestack/radio';
import { OnboardingActionBar } from '@/components/onboarding/onboarding-action-bar';
import { BirthdayPicker } from '@/components/onboarding/birthday-picker';
import { DEFAULT_AVATAR_SOURCE } from '@/constants/avatar';
import { useInputHeight } from '@/hooks/use-input-height';
import { formatDate, MIN_BIRTHDAY_YEAR, parseBirthday } from '@/utils/profile-date';
import { redirectToError } from '@/utils/redirect-to-error';
import * as ImagePicker from 'expo-image-picker';
import { router, usePathname } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Calendar, Camera, Mars, Venus } from 'lucide-react-native';

import { useAuth } from '@/store/AuthContext';
import { updateMyProfile, uploadMyAvatar } from '@/services/userService';

type Gender = 'male' | 'female';

const MAX_NICKNAME_LENGTH = 20;
const MAX_AVATAR_SIZE = 5 * 1024 * 1024;

// The picker already limits the range; this guards a birthday prefilled from the profile.
function getBirthdayError(date: Date) {
  if (Number.isNaN(date.getTime())) return '请选择出生日期';
  if (date.getFullYear() < MIN_BIRTHDAY_YEAR) return `出生日期不能早于${MIN_BIRTHDAY_YEAR}年`;
  if (date.getTime() > Date.now()) return '出生日期不能晚于今天';
  return undefined;
}

export default function BasicInfoScreen() {
  const styles = useStyles();
  const palette = usePalette();
  const inputHeight = useInputHeight();
  const { user, completeBasicInfo } = useAuth();
  const pathname = usePathname();
  const editingProfile = pathname.startsWith('/account');

  const [avatar, setAvatar] = useState(user?.avatar ?? '');
  const [avatarMimeType, setAvatarMimeType] = useState<string | null>(null);
  const [avatarFilename, setAvatarFilename] = useState<string | null>(null);
  const [nickname, setNickname] = useState(user?.nickname ?? '');
  const [gender, setGender] = useState<Gender | undefined>(
    user?.gender === 'male' || user?.gender === 'female' ? user.gender : undefined
  );

  const [birthday, setBirthday] = useState(
    () => parseBirthday(user?.birthday)
  );

  const [showDatePicker, setShowDatePicker] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [nicknameTouched, setNicknameTouched] = useState(false);

  const trimmedNickname = nickname.trim();
  const nicknameError = nicknameTouched && !trimmedNickname ? '请输入姓名或昵称' : undefined;
  const birthdayError = birthday ? getBirthdayError(birthday) : undefined;
  const formValid = trimmedNickname.length > 0 && gender !== undefined && birthday !== undefined && !birthdayError;

  // 选择头像
  async function handleChooseAvatar() {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert('需要相册权限', '请允许应用访问相册，以便选择头像。');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (result.canceled || !result.assets?.length) {
        return;
      }

      const asset = result.assets[0];

      if (asset.fileSize && asset.fileSize > MAX_AVATAR_SIZE) {
        Alert.alert('图片过大', '请选择小于 5MB 的图片。');
        return;
      }

      setAvatar(asset.uri);
      setAvatarMimeType(asset.mimeType ?? null);
      setAvatarFilename(asset.fileName ?? null);
    } catch {
      redirectToError();
    }
  }

  // 选择出生日期
  function handleDateConfirm(selectedDate: Date) {
    setBirthday(selectedDate);
    setShowDatePicker(false);
  }

  // 提交资料
  async function handleSave() {
    if (submitting || !formValid || !birthday) return;
    Keyboard.dismiss();

    try {
      setSubmitting(true);

      const savedAvatar = avatar && avatar !== (user?.avatar ?? '')
        ? await uploadMyAvatar(avatar, avatarMimeType, avatarFilename)
        : avatar;

      await updateMyProfile({
        display_name: trimmedNickname,
        sex: gender === 'male' ? 1 : 2,
        birth_date: formatDate(birthday),
      });

      completeBasicInfo({
        nickname: trimmedNickname,
        avatar: savedAvatar,
        gender,
        birthday: formatDate(birthday),
      });

      if (editingProfile) {
        router.dismissTo('/(tabs)/profile');
      } else {
        // This form stays mounted when the user goes back from interests.
        setAvatar(savedAvatar);
        router.push('/(auth)/interests');
      }
    } catch {
      redirectToError();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <GlassScreen>
      <SafeAreaView style={styles.fill}>
        <KeyboardAvoidingView
          style={styles.fill}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.fill}>
            <ScrollView
              style={styles.fill}
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {/* 页面标题 */}
              <View style={styles.header}>
                <Text dynamicTypeRamp="title1" style={styles.title}>
                  个人资料
                </Text>

                <Text dynamicTypeRamp="subheadline" style={styles.subtitle}>
                  让我们更好地了解你
                </Text>
              </View>

              {/* 头像上传 */}
              <View style={styles.avatarSection}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="选择个人头像"
                  onPress={handleChooseAvatar}
                  style={({ pressed }) => [styles.avatarButton, pressed && styles.pressed]}
                >
                  <Avatar size="2xl" style={styles.avatar}>
                    <AvatarImage
                      source={avatar ? { uri: avatar } : DEFAULT_AVATAR_SOURCE}
                      alt="个人头像"
                    />
                    <AvatarBadge style={styles.cameraBadge}>
                      <Camera size={14} color={palette.primaryForeground} strokeWidth={2} accessible={false} />
                    </AvatarBadge>
                  </Avatar>
                </Pressable>

                <Text dynamicTypeRamp="subheadline" style={styles.avatarHint}>
                  点击更换头像
                </Text>

                <Text dynamicTypeRamp="caption1" style={styles.avatarCaption}>
                  支持 JPG、PNG、WebP，最大 5MB
                </Text>
              </View>

              {/* 表单 */}
              <ContentSurface style={styles.form}>
                {/* 昵称 */}
                <View style={styles.field}>
                  <View style={styles.fieldHeader}>
                    <Text dynamicTypeRamp="subheadline" style={styles.label}>
                      姓名 / 昵称
                      <Text style={styles.required}> *</Text>
                    </Text>

                    <Text dynamicTypeRamp="caption1" style={styles.counter}>
                      {nickname.length}/{MAX_NICKNAME_LENGTH}
                    </Text>
                  </View>

                  <Input variant="outline" isInvalid={Boolean(nicknameError)} style={styles.textField}>
                    <InputField
                      accessibilityLabel="姓名或昵称，必填"
                      value={nickname}
                      onChangeText={value => setNickname(value.slice(0, MAX_NICKNAME_LENGTH))}
                      onBlur={() => setNicknameTouched(true)}
                      placeholder="请输入你的名字或好记的昵称"
                      placeholderTextColor={palette.placeholder}
                      maxLength={MAX_NICKNAME_LENGTH}
                      returnKeyType="done"
                    />
                  </Input>

                  {nicknameError && (
                    <Text dynamicTypeRamp="footnote" style={styles.error} accessibilityLiveRegion="polite">
                      {nicknameError}
                    </Text>
                  )}
                </View>

                {/* 性别 */}
                <View style={styles.field}>
                  <Text dynamicTypeRamp="subheadline" style={styles.label}>
                    性别
                    <Text style={styles.required}> *</Text>
                  </Text>

                  <RadioGroup
                    value={gender ?? ''}
                    onChange={value => setGender(value as Gender)}
                    accessibilityLabel="性别，必填"
                    style={styles.genderRow}
                  >
                    {([
                      { value: 'male', label: '男', Icon: Mars },
                      { value: 'female', label: '女', Icon: Venus },
                    ] as const).map(item => {
                      const selected = gender === item.value;
                      const GenderIcon = item.Icon;

                      return (
                        <Radio
                          key={item.value}
                          value={item.value}
                          accessibilityLabel={item.label}
                          style={[styles.genderOption, selected && styles.genderOptionSelected]}
                        >
                          <GenderIcon
                            size={20}
                            color={selected ? palette.primaryForeground : palette.foreground}
                            strokeWidth={2}
                            accessible={false}
                          />

                          <RadioLabel dynamicTypeRamp="body"
                            style={[styles.genderLabel, selected && styles.genderTextSelected]}
                          >
                            {item.label}
                          </RadioLabel>
                        </Radio>
                      );
                    })}
                  </RadioGroup>
                </View>

                {/* 出生日期 */}
                <View style={styles.field}>
                  <Text dynamicTypeRamp="subheadline" style={styles.label}>
                    出生日期
                    <Text style={styles.required}> *</Text>
                  </Text>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={birthday ? `出生日期：${formatDate(birthday)}` : '选择出生日期'}
                    onPress={() => { Keyboard.dismiss(); setShowDatePicker(true); }}
                    style={({ pressed }) => [styles.dateField, birthdayError && styles.fieldError, { minHeight: inputHeight }, pressed && styles.pressed]}
                  >
                    <Text dynamicTypeRamp="body"
                      style={[styles.dateValue, !birthday && styles.datePlaceholder]}
                    >
                      {birthday
                        ? formatDate(birthday)
                        : '请选择出生日期'}
                    </Text>

                    <Calendar size={16} color={palette.mutedForeground} strokeWidth={2} accessible={false} />
                  </Pressable>

                  {birthdayError && (
                    <Text dynamicTypeRamp="footnote" style={styles.error} accessibilityLiveRegion="polite">
                      {birthdayError}
                    </Text>
                  )}

                </View>
              </ContentSurface>
            </ScrollView>

            {/* 底部按钮 */}
            <OnboardingActionBar transparent>
              <DarkButton
                size="large"
                label="下一步"
                onPress={handleSave}
                loading={submitting}
                disabled={!formValid}
              />
            </OnboardingActionBar>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
      <BirthdayPicker visible={showDatePicker} value={birthday} onConfirm={handleDateConfirm} onClose={() => setShowDatePicker(false)} />
    </GlassScreen>
  );
}

const useStyles = createStyles(palette => ({
  fill: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 24 },
  header: { marginBottom: 28, gap: 6 },
  title: { ...Typography.title1, color: palette.foreground },
  subtitle: { ...Typography.subhead, color: palette.mutedForeground },
  avatarSection: { marginBottom: 32, alignItems: 'center' },
  avatarButton: { borderRadius: 48 },
  pressed: { opacity: DIMMED_OPACITY },
  avatar: { borderWidth: 1, borderColor: palette.border },
  cameraBadge: { height: 28, width: 28 },
  avatarHint: { ...Typography.subheadEmphasized, marginTop: 12, color: palette.foreground },
  avatarCaption: { ...Typography.caption1, marginTop: 4, color: palette.mutedForeground },
  form: { gap: 20, padding: 20 },
  field: { gap: 8 },
  fieldHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { ...Typography.subhead, color: palette.foreground },
  required: { color: palette.destructive },
  counter: { ...Typography.caption1, color: palette.mutedForeground },
  textField: { paddingInline: 14 },
  fieldError: { borderColor: palette.destructive },
  error: { ...Typography.footnote, color: palette.destructive },
  genderRow: { flexDirection: 'row', gap: 12 },
  genderOption: { minHeight: 48, paddingVertical: 12, flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 12, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.muted },
  genderOptionSelected: { borderColor: palette.primary, backgroundColor: palette.primary },
  genderLabel: { ...Typography.body, color: palette.foreground },
  genderTextSelected: { color: palette.primaryForeground },
  dateField: { paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 12, borderWidth: 1, borderColor: palette.controlBorder, backgroundColor: palette.surface, paddingHorizontal: 14 },
  dateValue: { ...Typography.body, color: palette.foreground },
  datePlaceholder: { color: palette.mutedForeground },
}));
