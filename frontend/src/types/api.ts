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
