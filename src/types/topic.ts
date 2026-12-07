export interface TopicItem {
  id: number;
  title: string;
  icon_key: string;
  summary: string;
  prompt: string;
  category: string;
  life_stage: string | null;
  participant_count: number;
  recommendation_source: string | null;
  source_kind: string | null;
  media_count: number;
  family_prompt_id: number | null;
  interview_question_id: number | null;
}

export interface RecommendedTopicsResponse {
  items: TopicItem[];
  page: number;
  page_size: number;
  total: number;
}
