export type YouthPartnerPhoto = {
  image_url: string;
  url_expires_at: string;
  width_px: number;
  height_px: number;
};

export type YouthPartner = {
  display_name: string;
  major: string | null;
  education_label: string | null;
  bio: string | null;
  tags: string[];
  photo: YouthPartnerPhoto | null;
  partner_id: number;
  service_version_id: number;
  services: { service_version_id: number; name: string }[];
  completed_service_count: number;
  average_rating: number | null;
  rating_count: number;
  earliest_start_at: string | null;
  availability_label: string | null;
};

export type YouthPartnersResponse = {
  items: YouthPartner[];
  page: number;
  page_size: number;
  total: number;
};

export type YouthPartnerDetail = Omit<YouthPartner, 'service_version_id'> & {
  specialties: string[];
  message_to_users: string | null;
  total_service_seconds: number;
  is_marked: boolean;
  can_book: boolean;
  can_consult: boolean;
};
