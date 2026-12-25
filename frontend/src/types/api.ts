export type UserRole = "visitor" | "registered" | "teacher" | "admin";
export type ThemeMode = "light" | "dark";

export interface UserPublic {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  preferred_theme: ThemeMode;
  last_login_at: string | null;
  created_at: string;
}

export interface AuthTokenResponse {
  access_token: string;
  token_type: "bearer";
  expires_in: number;
  refresh_token?: string | null;
  user: UserPublic;
}

export interface LoginPayload {
  email: string;
  password: string;
  device_info?: string;
}

export interface RegisterPayload {
  full_name: string;
  email: string;
  password: string;
  preferred_theme?: ThemeMode;
}

export interface UserUpdatePayload {
  full_name?: string;
  preferred_theme?: ThemeMode;
}

export type SearchEntityType = "state" | "ruler" | "event" | "story_map";

export interface SearchResultItem {
  entity_type: SearchEntityType;
  id: string;
  title: string;
  subtitle: string | null;
  slug: string | null;
  year: number | null;
  score: number;
}

export interface SearchResponse {
  query: string;
  total: number;
  results: SearchResultItem[];
}

export type MapFeatureKind = "border" | "route" | "event";

export interface GeoJSONGeometry {
  type: "Point" | "LineString" | "MultiLineString" | "Polygon" | "MultiPolygon";
  coordinates: unknown;
}

export interface BorderFeatureProperties {
  feature_kind: "border";
  border_id: string;
  state_id: string;
  state_name: string;
  state_slug: string;
  color_hex: string;
  capital_name: string | null;
  region_tag: string;
  area_km2: number;
  valid_from_year: number;
  valid_to_year: number;
}

export interface RouteFeatureProperties {
  feature_kind: "route";
  route_id: string;
  name: string;
  route_type: "trade" | "campaign" | "migration" | "maritime" | string;
  color_hex: string;
  state_id: string | null;
  summary: string | null;
  valid_from_year: number;
  valid_to_year: number;
}

export interface EventFeatureProperties {
  feature_kind: "event";
  event_id: string;
  title: string;
  slug: string;
  event_year: number;
  event_date_label: string | null;
  event_type: "battle" | "treaty" | "foundation" | "reform" | "discovery" | "crisis" | string;
  summary: string;
  importance_level: number;
}

export type MapFeatureProperties =
  | BorderFeatureProperties
  | RouteFeatureProperties
  | EventFeatureProperties;

export interface MapGeoJSONFeature {
  type: "Feature";
  id: string;
  geometry: GeoJSONGeometry;
  properties: MapFeatureProperties;
}

export interface MapSnapshotMetadata {
  year?: number;
  zoom?: number;
  tolerance?: number;
  window?: number;
  include_routes?: boolean;
  counts?: {
    borders: number;
    routes: number;
    events: number;
  };
}

export interface MapGeoJSONFeatureCollection {
  type: "FeatureCollection";
  features: MapGeoJSONFeature[];
  metadata: MapSnapshotMetadata;
}

export interface CompareStateChange {
  state_id: string;
  state_name: string;
  state_slug: string;
  color_hex: string;
  area_a_km2: number;
  area_b_km2: number;
  area_diff_km2: number;
  status: "founded" | "dissolved" | "expanded" | "contracted" | "unchanged";
}

export interface CompareSummary {
  newly_founded: string[];
  dissolved: string[];
  persisting: string[];
  total_area_a_km2: number;
  total_area_b_km2: number;
  total_area_diff_km2: number;
  state_changes: CompareStateChange[];
}

export interface MapCompareResponse {
  year_a: number;
  year_b: number;
  zoom: number;
  layer_a: MapGeoJSONFeatureCollection;
  layer_b: MapGeoJSONFeatureCollection;
  summary: CompareSummary;
}

export interface RulerPublic {
  id: string;
  name: string;
  title: string | null;
  reign_start_year: number;
  reign_end_year: number;
  biography_summary: string | null;
  portrait_note: string | null;
}

export interface StateEventBrief {
  id: string;
  title: string;
  slug: string;
  event_year: number;
  event_date_label: string | null;
  event_type: string;
  involvement_role: string;
  importance_level: number;
}

export interface StateDetailResponse {
  id: string;
  name: string;
  slug: string;
  short_summary: string;
  full_description: string | null;
  capital_name: string | null;
  founding_year: number;
  dissolution_year: number | null;
  color_hex: string;
  region_tag: string;
  queried_year: number | null;
  active_ruler: RulerPublic | null;
  rulers: RulerPublic[];
  events: StateEventBrief[];
}

export interface EventParticipantPublic {
  state_id: string;
  state_name: string;
  state_slug: string;
  color_hex: string;
  involvement_role: string;
}

export interface CauseEffectLinkPublic {
  event_id: string;
  event_title: string;
  event_slug: string;
  event_year: number;
  relation_type: string;
  explanation: string;
  strength: number;
}

export interface EventDetailResponse {
  id: string;
  title: string;
  slug: string;
  event_year: number;
  event_date_label: string | null;
  event_type: string;
  summary: string;
  detail_md: string | null;
  importance_level: number;
  lon: number;
  lat: number;
  participants: EventParticipantPublic[];
  causes: CauseEffectLinkPublic[];
  effects: CauseEffectLinkPublic[];
}

export interface TimelineMarkerItem {
  year: number;
  label: string;
  event_slug: string | null;
  importance_level: number;
}

export interface TimelineMarkersResponse {
  min_year: number;
  max_year: number;
  markers: TimelineMarkerItem[];
}

export type NotebookTargetType = "state" | "event" | "year" | "story";

export interface NotebookCreatePayload {
  target_type: NotebookTargetType;
  target_id?: string | null;
  target_year?: number | null;
  title: string;
  note_md?: string | null;
}

export interface NotebookItemResponse {
  id: string;
  user_id: string;
  target_type: NotebookTargetType;
  target_id: string | null;
  target_year: number | null;
  title: string;
  note_md: string | null;
  created_at: string;
  updated_at: string;
}

export interface NotebookUpdatePayload {
  title?: string;
  note_md?: string | null;
  target_year?: number | null;
}

export interface NotebookListResponse {
  items: NotebookItemResponse[];
  total: number;
}

export type CauseEffectChainDirection = "root" | "cause" | "effect";

export interface CauseEffectNode {
  id: string;
  title: string;
  slug: string;
  event_year: number;
  event_date_label: string | null;
  event_type: string;
  summary: string;
  importance_level: number;
  state_ids: string[];
}

export interface CauseEffectEdge {
  id: string;
  cause_event_id: string;
  effect_event_id: string;
  relation_type: string;
  explanation: string;
  strength: number;
}

export interface CauseEffectGraphResponse {
  nodes: CauseEffectNode[];
  edges: CauseEffectEdge[];
  total_nodes: number;
  total_edges: number;
}

export interface CauseEffectChainNode extends CauseEffectNode {
  depth: number;
  direction: CauseEffectChainDirection;
}

export interface CauseEffectChainResponse {
  root_event_id: string;
  max_depth: number;
  nodes: CauseEffectChainNode[];
  edges: CauseEffectEdge[];
  total_nodes: number;
  total_edges: number;
}

export interface StoryCameraBBox {
  west: number;
  south: number;
  east: number;
  north: number;
}

export interface StoryStepResponse {
  id: string;
  step_order: number;
  target_year: number;
  title: string;
  narration_md: string;
  focus_state_id: string | null;
  focus_event_id: string | null;
  camera_bbox_json: StoryCameraBBox | null;
}

export interface StoryMapSummaryResponse {
  id: string;
  title: string;
  slug: string;
  subtitle: string | null;
  era_label: string | null;
  estimated_minutes: number;
  step_count: number;
}

export interface StoryMapListResponse {
  items: StoryMapSummaryResponse[];
  total: number;
}

export interface StoryMapDetailResponse {
  id: string;
  title: string;
  slug: string;
  subtitle: string | null;
  era_label: string | null;
  estimated_minutes: number;
  steps: StoryStepResponse[];
}

export type QuestionType = "mcq" | "map_click" | "chronology" | "cause_effect_match";
export type QuestionDifficulty = "easy" | "medium" | "hard";
export type QuizMode = "standard" | "weak_areas" | "retry_wrong";
export type MasteryLevel = "weak" | "developing" | "mastered";

export interface QuizSessionCreatePayload {
  year_from?: number | null;
  year_to?: number | null;
  state_id?: string | null;
  difficulty?: QuestionDifficulty | null;
  question_types?: QuestionType[] | null;
  count?: number;
  mode?: QuizMode;
  join_code?: string | null;
}

export interface QuizOptionPublic {
  id: string;
  option_text: string;
  pair_role: string | null;
}

export interface QuizQuestionPublic {
  id: string;
  prompt_text: string;
  question_type: QuestionType;
  year_from: number;
  year_to: number;
  state_id: string | null;
  event_id: string | null;
  difficulty: QuestionDifficulty;
  options: QuizOptionPublic[];
}

export interface QuizSessionStartResponse {
  session_id: string;
  mode: QuizMode;
  assignment_id: string | null;
  assignment_title: string | null;
  total_questions: number;
  questions: QuizQuestionPublic[];
  created_at: string;
}

export interface CauseEffectPairInput {
  cause_option_id: string;
  effect_option_id: string;
}

export interface QuizAnswerSubmitPayload {
  question_id: string;
  selected_option_id?: string | null;
  clicked_lat?: number | null;
  clicked_lng?: number | null;
  ordered_option_ids?: string[] | null;
  matched_pairs?: CauseEffectPairInput[] | null;
  response_time_ms?: number | null;
}

export interface FocusCoords {
  lat: number;
  lng: number;
}

export interface QuizAnswerFeedbackResponse {
  answer_id: string;
  session_id: string;
  question_id: string;
  question_type: QuestionType;
  is_correct: boolean;
  explanation: string | null;
  option_feedback: string | null;
  distance_km: number | null;
  tolerance_km: number | null;
  focus_coords: FocusCoords | null;
  focus_year: number;
  state_id: string | null;
  event_id: string | null;
  correct_option_ids: string[];
}

export interface QuizSessionCompleteResponse {
  session_id: string;
  total_questions: number;
  answered_count: number;
  correct_count: number;
  score_percent: number;
  duration_seconds: number;
  completed_at: string;
}

export interface CenturyMasteryItem {
  century_label: string;
  year_from: number;
  year_to: number;
  total_answered: number;
  correct_count: number;
  accuracy_percent: number;
  mastery_level: MasteryLevel;
}

export interface QuizAnalyticsResponse {
  total_sessions: number;
  completed_sessions: number;
  total_answered: number;
  total_correct: number;
  overall_accuracy_percent: number;
  retry_wrong_count: number;
  centuries: CenturyMasteryItem[];
  weak_centuries: CenturyMasteryItem[];
}

// ---------------------------------------------------------------------------
// Faz 13: Teacher Studio & Admin GIS / Review / Entity / Audit Types
// ---------------------------------------------------------------------------

export type QuestionStatus = "pending" | "approved" | "rejected";
export type ReviewDecision = "approved" | "rejected";
export type HistoricalEventType =
  | "battle"
  | "treaty"
  | "foundation"
  | "reform"
  | "discovery"
  | "crisis";
export type CauseEffectRelationType = "direct" | "structural" | "trigger" | "consequence";
export type HistoricalRouteType = "trade" | "campaign" | "migration" | "maritime";

export interface TeacherOptionCreatePayload {
  option_text: string;
  sort_order: number;
  is_correct: boolean;
  feedback_text?: string | null;
  metadata_json?: Record<string, unknown> | null;
}

export interface TeacherQuestionCreatePayload {
  prompt_text: string;
  question_type: QuestionType;
  year_from: number;
  year_to: number;
  state_id?: string | null;
  event_id?: string | null;
  target_lat?: number | null;
  target_lng?: number | null;
  tolerance_km?: number | null;
  difficulty: QuestionDifficulty;
  explanation?: string | null;
  options: TeacherOptionCreatePayload[];
}

export interface TeacherOptionResponse {
  id: string;
  option_text: string;
  sort_order: number;
  is_correct: boolean;
  feedback_text: string | null;
}

export interface TeacherQuestionResponse {
  id: string;
  prompt_text: string;
  question_type: QuestionType;
  year_from: number;
  year_to: number;
  state_id: string | null;
  event_id: string | null;
  difficulty: QuestionDifficulty;
  explanation: string | null;
  status: QuestionStatus;
  review_note: string | null;
  created_at: string;
  options: TeacherOptionResponse[];
}

export interface TeacherQuestionListResponse {
  total: number;
  items: TeacherQuestionResponse[];
}

export interface TeacherAssignmentCreatePayload {
  title: string;
  filter_json?: Record<string, unknown> | null;
  question_ids?: string[] | null;
  expires_at?: string | null;
}

export interface TeacherAssignmentResponse {
  id: string;
  teacher_id: string;
  title: string;
  join_code: string;
  filter_json: Record<string, unknown> | null;
  question_ids: string[] | null;
  expires_at: string | null;
  is_active: boolean;
  created_at: string;
}

export interface TeacherAssignmentListResponse {
  total: number;
  items: TeacherAssignmentResponse[];
}

export interface AssignmentStudentAttemptRow {
  session_id: string;
  student_name: string;
  student_email: string | null;
  total_questions: number;
  correct_count: number;
  score_percent: number;
  duration_seconds: number | null;
  completed_at: string | null;
}

export interface TeacherAssignmentReportResponse {
  assignment_id: string;
  title: string;
  join_code: string;
  is_active: boolean;
  expires_at: string | null;
  total_attempts: number;
  completed_attempts: number;
  average_score_percent: number;
  average_duration_seconds: number | null;
  attempts: AssignmentStudentAttemptRow[];
}

export interface AdminQuestionOptionItem {
  id: string;
  option_text: string;
  sort_order: number;
  is_correct: boolean;
  feedback_text: string | null;
  metadata_json: Record<string, unknown> | null;
}

export interface AdminPendingQuestionItem {
  id: string;
  prompt_text: string;
  question_type: QuestionType;
  year_from: number;
  year_to: number;
  state_id: string | null;
  event_id: string | null;
  difficulty: QuestionDifficulty;
  explanation: string | null;
  status: QuestionStatus;
  review_note: string | null;
  created_by: string;
  approved_by: string | null;
  created_at: string;
  updated_at: string;
  options: AdminQuestionOptionItem[];
}

export interface AdminPendingQuestionListResponse {
  total: number;
  page: number;
  page_size: number;
  items: AdminPendingQuestionItem[];
}

export interface AdminQuestionReviewPayload {
  decision: ReviewDecision;
  review_note?: string | null;
}

export interface AdminUserItem {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  preferred_theme: "light" | "dark";
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminUserListResponse {
  total: number;
  page: number;
  page_size: number;
  items: AdminUserItem[];
}

export interface AdminUserUpdatePayload {
  role?: UserRole;
  is_active?: boolean;
}

export interface BorderValidatePayload {
  geojson: Record<string, unknown>;
  auto_fix: boolean;
}

export interface BorderValidateResponse {
  is_valid: boolean;
  original_is_valid: boolean;
  was_fixed: boolean;
  reason: string | null;
  geometry_type: string;
  feature_count: number;
  area_km2: number;
  bbox: number[] | null;
  warnings: string[];
  preview_geojson: Record<string, unknown> | null;
}

export interface BorderImportPayload {
  state_id: string;
  valid_from_year: number;
  valid_to_year: number;
  source_note?: string | null;
  auto_fix: boolean;
  geojson: Record<string, unknown>;
}

export interface BorderImportResponse {
  id: string;
  state_id: string;
  valid_from_year: number;
  valid_to_year: number;
  area_km2: number;
  source_note: string | null;
  was_fixed: boolean;
  warnings: string[];
  created_at: string;
}

export interface AuditLogItem {
  id: string;
  actor_user_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  diff_json: Record<string, unknown> | null;
  ip_hash: string | null;
  created_at: string;
}

export interface AuditLogListResponse {
  total: number;
  page: number;
  page_size: number;
  items: AuditLogItem[];
}

export interface StateCreatePayload {
  name: string;
  slug: string;
  short_summary: string;
  full_description?: string | null;
  capital_name?: string | null;
  founding_year: number;
  dissolution_year?: number | null;
  color_hex: string;
  region_tag: string;
}

export interface StateAdminResponse {
  id: string;
  name: string;
  slug: string;
  short_summary: string;
  full_description: string | null;
  capital_name: string | null;
  founding_year: number;
  dissolution_year: number | null;
  color_hex: string;
  region_tag: string;
  created_at: string;
  updated_at: string;
}

export interface RulerCreatePayload {
  state_id: string;
  name: string;
  title?: string | null;
  reign_start_year: number;
  reign_end_year: number;
  biography_summary?: string | null;
  portrait_note?: string | null;
}

export interface RulerAdminResponse {
  id: string;
  state_id: string;
  name: string;
  title: string | null;
  reign_start_year: number;
  reign_end_year: number;
  biography_summary: string | null;
  portrait_note: string | null;
  created_at: string;
  updated_at: string;
}

export interface EventCreatePayload {
  title: string;
  slug: string;
  event_year: number;
  event_date_label?: string | null;
  event_type: HistoricalEventType;
  summary: string;
  detail_md?: string | null;
  latitude: number;
  longitude: number;
  importance_level: number;
}

export interface EventAdminResponse {
  id: string;
  title: string;
  slug: string;
  event_year: number;
  event_date_label: string | null;
  event_type: HistoricalEventType;
  summary: string;
  detail_md: string | null;
  importance_level: number;
  created_at: string;
  updated_at: string;
}

export interface RouteCreatePayload {
  name: string;
  route_type: HistoricalRouteType;
  valid_from_year: number;
  valid_to_year: number;
  state_id?: string | null;
  summary?: string | null;
  coordinates: number[][];
  color_hex: string;
}

export interface RouteAdminResponse {
  id: string;
  name: string;
  route_type: HistoricalRouteType;
  valid_from_year: number;
  valid_to_year: number;
  state_id: string | null;
  summary: string | null;
  color_hex: string;
  created_at: string;
  updated_at: string;
}

export interface StoryMapCreatePayload {
  title: string;
  slug: string;
  subtitle?: string | null;
  era_label?: string | null;
  estimated_minutes: number;
  is_published: boolean;
}

export interface StoryMapAdminResponse {
  id: string;
  title: string;
  slug: string;
  subtitle: string | null;
  era_label: string | null;
  estimated_minutes: number;
  is_published: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface StoryStepCreatePayload {
  step_order: number;
  target_year: number;
  title: string;
  narration_md: string;
  focus_state_id?: string | null;
  focus_event_id?: string | null;
  camera_bbox_json?: Record<string, unknown> | null;
}

export interface StoryStepAdminResponse {
  id: string;
  story_map_id: string;
  step_order: number;
  target_year: number;
  title: string;
  narration_md: string;
  focus_state_id: string | null;
  focus_event_id: string | null;
  camera_bbox_json: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export interface DeleteEntityResponse {
  deleted: boolean;
  entity_type: string;
  entity_id: string;
}

