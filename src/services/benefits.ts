import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { get } from '@/platform/http';

export type BenefitEnterprise = {
  enterprise_id: number;
  code: string;
  display_name: string;
  icon_url: string | null;
  status: string;
};

export type BenefitCard = {
  available_balance_id: number | null;
  service_code: string;
  service_version_id: number;
  icon_key: string;
  name: string;
  summary: string;
  description_ref: string | null;
  terms_ref: string | null;
  fulfillment_mode: string;
  online_handler: string | null;
  online_duration_minutes: number | null;
  offline_duration_minutes: number | null;
  appointment_handler: string | null;
  valid_from: string | null;
  valid_until: string | null;
  display_timezone: string | null;
  granted_count: number;
  reserved_count: number;
  used_count: number;
  remaining_count: number;
  status: string;
  sort_order: number;
};

export type BenefitContact = {
  enterprise_member_id: number;
  work_display_name: string;
  work_title: string;
  work_phone: string;
};

export type BenefitPackage = {
  package_id: number;
  plan_name: string;
  icon_url: string | null;
  grant_ids: number[];
  cards: BenefitCard[];
  contacts: BenefitContact[];
};

export type BenefitPlan = {
  enterprise: BenefitEnterprise;
  card_count: number;
  packages: BenefitPackage[];
};

export type BenefitPlansResponse = {
  items: BenefitPlan[];
  page: number;
  page_size: number;
  total: number;
};

export function enterpriseBenefits({ enterprise, packages }: BenefitPlan) {
  const items = packages.flatMap(plan => plan.cards.map(benefit => ({
    id: `${plan.package_id}-${benefit.service_version_id}-${benefit.sort_order}`,
    planName: plan.plan_name,
    benefit,
  })));
  return { enterprise, items };
}

export function fetchBenefitPlans(page: number) {
  return get<BenefitPlansResponse>(
    `/api/users/me/benefit-plans?paginate=true&sort=default&group_by=enterprise&page=${page}&page_size=20`
  );
}

export const demoServiceCode = 'MEIKE-DEMO';
export const demoCodePlan: BenefitPackage = {
  package_id: 0,
  plan_name: '声音记录体验计划',
  icon_url: null,
  grant_ids: [],
  cards: [{
    available_balance_id: null,
    service_code: 'voice-demo',
    service_version_id: 0,
    icon_key: 'mic',
    name: '声音记录体验',
    summary: '录下一个想留住的故事',
    description_ref: null,
    terms_ref: null,
    fulfillment_mode: 'online',
    online_handler: null,
    online_duration_minutes: null,
    offline_duration_minutes: null,
    appointment_handler: null,
    valid_from: null,
    valid_until: null,
    display_timezone: null,
    granted_count: 1,
    reserved_count: 0,
    used_count: 0,
    remaining_count: 1,
    status: 'available',
    sort_order: 0,
  }],
  contacts: [],
};

export const demoEnterpriseGroup = enterpriseBenefits({
  enterprise: { enterprise_id: 0, code: 'meike-demo', display_name: '美刻体验', icon_url: null, status: 'active' },
  card_count: demoCodePlan.cards.length,
  packages: [demoCodePlan],
});

function bindingKey(accountId: string) {
  const suffix = Array.from(accountId, character => character.codePointAt(0)?.toString(16)).join('-');
  return `mars-benefits-demo-${suffix}`;
}

export async function loadDemoBinding(accountId: string): Promise<boolean> {
  const key = bindingKey(accountId);
  if (Platform.OS === 'web') return globalThis.localStorage.getItem(key) === '1';

  const file = new File(Paths.document, `${key}.txt`);
  return file.exists && await file.text() === '1';
}

export function saveDemoBinding(accountId: string) {
  const key = bindingKey(accountId);
  if (Platform.OS === 'web') {
    globalThis.localStorage.setItem(key, '1');
    return;
  }

  const file = new File(Paths.document, `${key}.txt`);
  if (!file.exists) file.create();
  file.write('1');
}
