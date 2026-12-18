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

