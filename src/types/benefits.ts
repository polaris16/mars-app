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

export type BenefitServiceOrderLocation = {
  area_code: string;
  time_zone: string;
  travel_after_minutes: number;
  travel_before_minutes: number;
  location_id: number;
  grant_location_id: number | null;
};

export type BenefitServiceOrder = {
  order_id: number;
  balance_id: number;
  enterprise_name: string;
  benefit_name: string;
  booking_request_id: number | null;
  status: string;
  version: number;
  memory_session_id: number | null;
  assignee_user_id: number | null;
  scheduled_start_at: string | null;
  scheduled_end_at: string | null;
  reserved_at: string | null;
  started_at: string | null;
  finished_at: string | null;
  result_ref: string | null;
  terminal_reason: string | null;
  created_at: string;
  request_data: { location?: BenefitServiceOrderLocation | null } | null;
  remaining_count: number;
  contact: unknown | null;
  booking_status: string | null;
  booking: string | null;
  confirm_by: string | null;
  confirmed_at: string | null;
  checked_in_at: string | null;
  service_duration_seconds: number | null;
  location: BenefitServiceOrderLocation | null;
  reason_text: string | null;
  available_actions: string[];
  rating: number | null;
  reserved_count: number;
  used_count: number;
};

export type BenefitServiceOrdersResponse = {
  items: BenefitServiceOrder[];
  page: number;
  page_size: number;
  total: number;
};
