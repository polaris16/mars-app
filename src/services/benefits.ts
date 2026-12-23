import type { BenefitPlan, BenefitPlansResponse, BenefitPackage, BenefitServiceOrdersResponse } from '@/types/benefits';
import type { YouthPartnerDetail, YouthPartnersResponse } from '@/types/youth-partner';
import type { YouthBookingOptions, YouthBookingOrder, YouthBookingRequest } from '@/types/youth-booking';
import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { get, post } from '@/platform/http';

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

export function fetchMyBenefitServiceOrders(page = 1, pageSize = 20) {
  const query = new URLSearchParams({
    paginate: 'true',
    sort: 'default',
    page: String(page),
    page_size: String(pageSize),
  });
  return get<BenefitServiceOrdersResponse>(`/api/users/me/benefit-service-orders?${query}`);
}

export function fetchYouthPartners(balanceId: string, page = 1, pageSize = 20) {
  const query = new URLSearchParams({
    available_today: 'false',
    sort: 'default',
    paginate: 'true',
    page: String(page),
    page_size: String(pageSize),
  });
  return get<YouthPartnersResponse>(
    `/api/users/me/benefit-balances/${encodeURIComponent(balanceId)}/youth-partners?${query}`
  );
}

export function fetchYouthPartnerDetail(id: string, balanceId: string) {
  const query = new URLSearchParams({ balance_id: balanceId });
  return get<YouthPartnerDetail>(`/api/youth-partners/${encodeURIComponent(id)}?${query}`);
}

export function fetchYouthBookingOptions(balanceId: string, partnerId: string) {
  return get<YouthBookingOptions>(
    `/api/users/me/benefit-balances/${encodeURIComponent(balanceId)}/youth-partners/${encodeURIComponent(partnerId)}/booking-options`
  );
}

export function createYouthBooking(balanceId: string, body: YouthBookingRequest, idempotencyKey: string) {
  return post<YouthBookingOrder>(
    `/api/users/me/benefit-balances/${encodeURIComponent(balanceId)}/youth-partner-bookings`,
    body,
    { headers: { 'Idempotency-Key': idempotencyKey } }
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
