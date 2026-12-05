import { Palette } from '@/constants/colors';
import { DIMMED_OPACITY } from '@/constants/interaction';
import { Typography } from '@/constants/typography';
import { GlassScreen } from '@/components/glass-surface';
import { ContentSurface } from '@/components/content-surface';
import { DarkButton } from '@/components/dark-button';
import { OnboardingActionBar } from '@/components/onboarding-action-bar';
import { BirthdayPicker } from '@/components/birthday-picker';
import { DEFAULT_AVATAR_SOURCE } from '@/constants/avatar';
import { useInputHeight } from '@/hooks/use-input-height';
import { formatDate, MIN_BIRTHDAY_YEAR, parseBirthday } from '@/utils/profile-date';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { useAuth } from '@/store/AuthContext';
import { updateMyProfile } from '@/services/userService';

type Gender = 'male' | 'female';

const MAX_NICKNAME_LENGTH = 20;
const MAX_AVATAR_SIZE = 5 * 1024 * 1024;

export default function BasicInfoScreen() {
  const inputHeight = useInputHeight();
  const { user, completeBasicInfo } = useAuth();

  const [avatar, setAvatar] = useState(user?.avatar ?? '');
  const [nickname, setNickname] = useState(user?.nickname ?? '');
  const [gender, setGender] = useState<Gender | undefined>(
    user?.gender === 'male' || user?.gender === 'female' ? user.gender : undefined
  );

  const [birthday, setBirthday] = useState(
    () => parseBirthday(user?.birthday)
  );

  const [showDatePicker, setShowDatePicker] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<{
    nickname?: string;
    gender?: string;
    birthday?: string;
  }>({});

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
    } catch (error) {
      console.error('选择头像失败:', error);
      Alert.alert('操作失败', '暂时无法选择头像，请重试。');
    }
  }

  // 选择出生日期
  function handleDateConfirm(selectedDate: Date) {
    setBirthday(selectedDate);
    setShowDatePicker(false);
    setErrors(prev => ({
      ...prev,
      birthday: undefined,
    }));
  }

  // 性别选择
  function handleSelectGender(value: Gender) {
    setGender(value);

    setErrors(prev => ({
      ...prev,
      gender: undefined,
    }));
  }

  // 表单验证
  function validateForm() {
    const nextErrors: typeof errors = {};

    if (!nickname.trim()) {
      nextErrors.nickname = '请输入姓名或昵称';
    } else if (nickname.trim().length > MAX_NICKNAME_LENGTH) {
      nextErrors.nickname = '昵称最多20个字符';
    }

    if (gender !== 'male' && gender !== 'female') {
      nextErrors.gender = '请选择性别';
    }

    if (!birthday || Number.isNaN(birthday.getTime())) {
      nextErrors.birthday = '请选择出生日期';
    } else if (birthday.getFullYear() < MIN_BIRTHDAY_YEAR) {
      nextErrors.birthday = `出生日期不能早于${MIN_BIRTHDAY_YEAR}年`;
    } else if (birthday.getTime() > Date.now()) {
      nextErrors.birthday = '出生日期不能晚于今天';
    }

    setErrors(nextErrors);

    return Object.keys(nextErrors).length === 0;
  }

  // 提交资料
  async function handleNextStep() {
    if (submitting) return;
    Keyboard.dismiss();

    if (!validateForm()) {
      return;
    }

    try {
      setSubmitting(true);

      await updateMyProfile({
        display_name: nickname.trim(),
        sex: gender === 'male' ? 1 : 2,
        birth_date: formatDate(birthday!),
      });

      completeBasicInfo({
        nickname: nickname.trim(),
        avatar,
        gender,
        birthday: birthday ? formatDate(birthday) : undefined,
      });

      router.replace('/(auth)/interests');
    } catch (error) {
      console.error('保存基础资料失败:', error);
      Alert.alert('保存失败', error instanceof Error ? error.message : '请稍后重试。');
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
              {/* 顶部区域 */}
              <View style={styles.topSpacer} />

              {/* 页面标题 */}
              <View style={styles.header}>
                <Text dynamicTypeRamp="title1" style={styles.title}>
                  完善个人资料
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
                  <View style={styles.avatar}>
                    <Image
                      source={avatar ? { uri: avatar } : DEFAULT_AVATAR_SOURCE}
                      style={styles.avatarImage}
                      resizeMode="cover"
                    />
                  </View>

                  <View style={styles.cameraBadge}>
                    <Ionicons name="camera-outline" size={14} color={Palette.primaryForeground} />
                  </View>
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

                  <TextInput style={[styles.textField, errors.nickname && styles.fieldError, { minHeight: inputHeight }]}
                    accessibilityLabel="姓名或昵称，必填"
                    value={nickname}
                    onChangeText={value => {
                      setNickname(
                        value.slice(0, MAX_NICKNAME_LENGTH)
                      );

                      setErrors(prev => ({
                        ...prev,
                        nickname: undefined,
                      }));
                    }}
                    placeholder="请输入你的名字或好记的昵称"
                    placeholderTextColor={Palette.placeholder}
                    maxLength={MAX_NICKNAME_LENGTH}
                    returnKeyType="done"
                  />

                  {errors.nickname && (
                    <Text dynamicTypeRamp="footnote" style={styles.error}>
                      {errors.nickname}
                    </Text>
                  )}
                </View>

                {/* 性别 */}
                <View style={styles.field}>
                  <Text dynamicTypeRamp="subheadline" style={styles.label}>
                    性别
                    <Text style={styles.required}> *</Text>
                  </Text>

                  <View style={styles.genderRow}>
                    {([
                      { value: 'male', label: '男', symbol: '♂' },
                      { value: 'female', label: '女', symbol: '♀' },
                    ] as const).map(item => {
                      const selected = gender === item.value;

                      return (
                        <Pressable
                          key={item.value}
                          accessibilityRole="radio"
                          accessibilityState={{ checked: selected }}
                          onPress={() => handleSelectGender(item.value)}
                          style={({ pressed }) => [styles.genderOption, selected && styles.genderOptionSelected, pressed && styles.pressed]}
                        >
                          <Text dynamicTypeRamp="title3"
                            style={[styles.genderSymbol, selected && styles.genderTextSelected]}
                          >
                            {item.symbol}
                          </Text>

                          <Text dynamicTypeRamp="body"
                            style={[styles.genderLabel, selected && styles.genderTextSelected]}
                          >
                            {item.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  {errors.gender && (
                    <Text dynamicTypeRamp="footnote" style={styles.error} accessibilityLiveRegion="polite">
                      {errors.gender}
                    </Text>
                  )}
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
                    style={({ pressed }) => [styles.dateField, errors.birthday && styles.fieldError, { minHeight: inputHeight }, pressed && styles.pressed]}
                  >
                    <Text dynamicTypeRamp="body"
                      style={[styles.dateValue, !birthday && styles.datePlaceholder]}
                    >
                      {birthday
                        ? formatDate(birthday)
                        : '请选择出生日期'}
                    </Text>

                    <Ionicons name="calendar-outline" size={16} color={Palette.mutedForeground} />
                  </Pressable>

                  {errors.birthday && (
                    <Text dynamicTypeRamp="footnote" style={styles.error} accessibilityLiveRegion="polite">
                      {errors.birthday}
                    </Text>
                  )}

                </View>
              </ContentSurface>
            </ScrollView>

            {/* 底部按钮 */}
            <OnboardingActionBar>
              <DarkButton
                size="large"
                label={submitting ? '保存中...' : '下一步 →'}
                onPress={handleNextStep}
                disabled={submitting}
              />
            </OnboardingActionBar>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
      {showDatePicker && (
        <BirthdayPicker value={birthday} onConfirm={handleDateConfirm} onClose={() => setShowDatePicker(false)} />
      )}
    </GlassScreen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingHorizontal: 20, paddingBottom: 24 },
  topSpacer: { height: 44 },
  header: { marginBottom: 28, gap: 6 },
  title: { ...Typography.title1, color: Palette.foreground },
  subtitle: { ...Typography.subhead, color: Palette.mutedForeground },
  avatarSection: { marginBottom: 32, alignItems: 'center' },
  avatarButton: { borderRadius: 48 },
  pressed: { opacity: DIMMED_OPACITY },
  avatar: { height: 96, width: 96, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderRadius: 9999, borderWidth: 1, borderColor: Palette.border, backgroundColor: Palette.accentSubtle },
  avatarImage: { height: '100%', width: '100%' },
  cameraBadge: { position: 'absolute', bottom: 0, right: 0, height: 28, width: 28, alignItems: 'center', justifyContent: 'center', borderRadius: 9999, borderWidth: 2, borderColor: Palette.surface, backgroundColor: Palette.primary },
  avatarHint: { ...Typography.subheadEmphasized, marginTop: 12, color: Palette.foreground },
  avatarCaption: { ...Typography.caption1, marginTop: 4, color: Palette.mutedForeground },
  form: { gap: 20, padding: 20 },
  field: { gap: 8 },
  fieldHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { ...Typography.subhead, color: Palette.foreground },
  required: { color: Palette.destructive },
  counter: { ...Typography.caption1, color: Palette.mutedForeground },
  textField: { ...Typography.body, borderRadius: 12, borderWidth: 1, borderColor: Palette.controlBorder, backgroundColor: Palette.surface, paddingHorizontal: 14, paddingVertical: 12, color: Palette.foreground },
  fieldError: { borderColor: Palette.destructive },
  error: { ...Typography.footnote, color: Palette.destructive },
  genderRow: { flexDirection: 'row', gap: 12 },
  genderOption: { minHeight: 48, paddingVertical: 12, flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 12, borderWidth: 1, borderColor: Palette.border, backgroundColor: Palette.muted },
  genderOptionSelected: { borderColor: Palette.primary, backgroundColor: Palette.primary },
  genderSymbol: { ...Typography.title3, color: Palette.foreground },
  genderLabel: { ...Typography.body, color: Palette.foreground },
  genderTextSelected: { color: Palette.primaryForeground },
  dateField: { paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 12, borderWidth: 1, borderColor: Palette.controlBorder, backgroundColor: Palette.surface, paddingHorizontal: 14 },
  dateValue: { ...Typography.body, color: Palette.foreground },
  datePlaceholder: { color: Palette.mutedForeground },
});
