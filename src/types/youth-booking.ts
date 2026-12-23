export type YouthBookingLocation = {
  location_id: number;
  name: string;
  area_code: string;
  time_zone: string;
  address: string;
  arrival_notes: string | null;
  travel_before_minutes: number;
  travel_after_minutes: number;
  sort_order: number;
};

export type YouthBookingSlot = {
  starts_at: string;
  ends_at: string;
  available_location_ids: number[];
};

export type YouthBookingDay = {
  date: string;
  available_count: number;
  slots: YouthBookingSlot[];
};

export type YouthBookingOptions = {
  time_zone: string;
  today: string;
  service_duration_minutes: number;
  locations: YouthBookingLocation[];
  days: YouthBookingDay[];
};

export type YouthBookingRequest = {
  partner_id: number;
  location_id: number;
  starts_at: string;
  booking: string;
};

export type YouthBookingLocationSnapshot = Omit<YouthBookingLocation, 'sort_order' | 'name' | 'address' | 'arrival_notes'>;

export type YouthBookingOrder = {
  order_id: number;
  balance_id: number;
  status: string;
  version: number;
  memory_session_id: number | null;
  assignee_user_id: number | null;
  scheduled_start_at: string;
  scheduled_end_at: string;
  reserved_at: string;
  started_at: string | null;
  finished_at: string | null;
  result_ref: string | null;
  terminal_reason: string | null;
  created_at: string;
  request_data: { location: YouthBookingLocationSnapshot };
  remaining_count: number;
  contact: unknown | null;
  booking_status: string;
  booking: string | null;
  confirm_by: string | null;
  confirmed_at: string | null;
  checked_in_at: string | null;
  service_duration_seconds: number | null;
  location: Omit<YouthBookingLocation, 'sort_order'> | null;
  reason_text: string | null;
  available_actions: string[];
  rating: number | null;
  reserved_count: number;
  used_count: number;
};
