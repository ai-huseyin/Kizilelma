import { authStorage } from "../platform/authStorage";
import { useAuthStore } from "../stores/authStore";
import { useThemeStore } from "../stores/themeStore";
import { resolveLocalFallback } from "./localFallbackData";
import type {
  AuthTokenResponse,
  CauseEffectChainResponse,
  CauseEffectGraphResponse,
  EventDetailResponse,
  LoginPayload,
  MapCompareResponse,
  MapGeoJSONFeatureCollection,
  NotebookCreatePayload,
  NotebookItemResponse,
  NotebookListResponse,
  NotebookTargetType,
  NotebookUpdatePayload,
  QuizAnalyticsResponse,
  QuizAnswerFeedbackResponse,
  QuizAnswerSubmitPayload,
  QuizSessionCompleteResponse,
  QuizSessionCreatePayload,
  QuizSessionStartResponse,
  RegisterPayload,
  RouteAdminResponse,
  RouteCreatePayload,
  RulerAdminResponse,
  RulerCreatePayload,
  SearchResponse,
  StateAdminResponse,
  StateCreatePayload,
  StateDetailResponse,
  StoryMapAdminResponse,
  StoryMapCreatePayload,
  StoryMapDetailResponse,
  StoryMapListResponse,
  StoryStepAdminResponse,
  StoryStepCreatePayload,
  TeacherAssignmentCreatePayload,
  TeacherAssignmentListResponse,
  TeacherAssignmentReportResponse,
  TeacherAssignmentResponse,
  TeacherQuestionCreatePayload,
  TeacherQuestionListResponse,
  TeacherQuestionResponse,
  TimelineMarkersResponse,
  UserPublic,
  UserRole,
  UserUpdatePayload,
  AdminPendingQuestionItem,
  AdminPendingQuestionListResponse,
  AdminQuestionReviewPayload,
  AdminUserItem,
  AdminUserListResponse,
  AdminUserUpdatePayload,
  AuditLogListResponse,
  BorderImportPayload,
  BorderImportResponse,
  BorderValidatePayload,
  BorderValidateResponse,
  DeleteEntityResponse,
  EventAdminResponse,
  EventCreatePayload,
  QuestionStatus,
} from "../types/api";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "/api/v1";

export class ApiError extends Error {
  public readonly status: number;
  public readonly detail: unknown;

  public constructor(message: string, status: number, detail?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

interface ApiRequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  skipAuthRefresh?: boolean;
}

let activeRefreshPromise: Promise<string | null> | null = null;

function extractErrorMessage(payload: unknown, fallback: string): string {
  if (typeof payload === "object" && payload !== null && "detail" in payload) {
    const detail = (payload as { detail: unknown }).detail;
    if (typeof detail === "string" && detail.trim().length > 0) {
      return detail;
    }
    if (Array.isArray(detail) && detail.length > 0) {
      const first = detail[0];
      if (typeof first === "object" && first !== null && "msg" in first) {
        const msg = (first as { msg: unknown }).msg;
        if (typeof msg === "string") return msg;
      }
    }
  }
  return fallback;
}

async function parseJsonSafely(response: Response): Promise<unknown> {
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    return null;
  }
  try {
    return (await response.json()) as unknown;
  } catch {
    return null;
  }
}

function buildHeaders(customHeaders?: HeadersInit, accessToken?: string | null): Headers {
  const headers = new Headers(customHeaders);
  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }
  if (authStorage.isMobile) {
    headers.set("X-Client-Platform", "mobile");
  }
  if (accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }
  return headers;
}

/**
 * Single-flight refresh queue: concurrent 401 responses await the same /auth/refresh request
 * to prevent duplicate refresh rotation and false reuse detection.
 */
export async function refreshAccessToken(): Promise<string | null> {
  if (activeRefreshPromise) {
    return activeRefreshPromise;
  }

  activeRefreshPromise = (async () => {
    try {
      const mobileRefresh = await authStorage.getRefreshToken();
      if (authStorage.isMobile && !mobileRefresh) {
        useAuthStore.getState().clearSession();
        return null;
      }

      const headers = buildHeaders();
      let requestBody: string | undefined;
      if (authStorage.isMobile && mobileRefresh) {
        headers.set("Content-Type", "application/json");
        requestBody = JSON.stringify({ refresh_token: mobileRefresh });
      }

      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: "POST",
        headers,
        body: requestBody,
        credentials: "include",
      });

      if (!response.ok) {
        await authStorage.clearRefreshToken();
        useAuthStore.getState().clearSession();
        return null;
      }

      const data = (await response.json()) as AuthTokenResponse;
      if (authStorage.isMobile && data.refresh_token) {
        await authStorage.setRefreshToken(data.refresh_token);
      }
      useAuthStore.getState().setSession(data.access_token, data.user);
      return data.access_token;
    } catch {
      useAuthStore.getState().clearSession();
      return null;
    } finally {
      activeRefreshPromise = null;
    }
  })();

  return activeRefreshPromise;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const { body, headers: customHeaders, skipAuthRefresh = false, ...rest } = options;

  const execute = async (token: string | null): Promise<Response> => {
    const headers = buildHeaders(customHeaders, token);
    let serializedBody: BodyInit | undefined;

    if (body !== undefined) {
      if (body instanceof FormData) {
        serializedBody = body;
      } else {
        headers.set("Content-Type", "application/json");
        serializedBody = JSON.stringify(body);
      }
    }

    return fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      headers,
      body: serializedBody,
      credentials: "include",
    });
  };

  const initialToken = useAuthStore.getState().accessToken;
  const methodName = rest.method ?? "GET";
  let response: Response;
  try {
    response = await execute(initialToken);
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw err;
    }
    const fallbackData = resolveLocalFallback(path, methodName, body);
    if (fallbackData !== undefined) {
      return fallbackData as T;
    }
    throw err;
  }

  const isAuthEndpoint =
    path.startsWith("/auth/login") ||
    path.startsWith("/auth/register") ||
    path.startsWith("/auth/refresh");

  if (response.status === 401 && !skipAuthRefresh && !isAuthEndpoint) {
    const refreshedToken = await refreshAccessToken();
    if (refreshedToken) {
      response = await execute(refreshedToken);
    }
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const parsed = await parseJsonSafely(response);

  if (!response.ok) {
    const isBackendUnavailable =
      response.status >= 500 || (response.status === 404 && parsed === null);
    if (isBackendUnavailable) {
      const fallbackData = resolveLocalFallback(path, methodName, body);
      if (fallbackData !== undefined) {
        return fallbackData as T;
      }
    }
    const fallbackMessage =
      response.status === 401
        ? "Oturumunuzun süresi dolmuş. Lütfen tekrar giriş yapın."
        : response.status === 403
          ? "Bu işlem için yetkiniz bulunmuyor."
          : response.status === 429
            ? "Çok fazla istek gönderdiniz. Lütfen kısa süre sonra tekrar deneyin."
            : "İstek işlenirken bir sunucu hatası oluştu.";
    throw new ApiError(extractErrorMessage(parsed, fallbackMessage), response.status, parsed);
  }

  return parsed as T;
}

export const authApi = {
  async login(payload: LoginPayload): Promise<AuthTokenResponse> {
    const data = await apiRequest<AuthTokenResponse>("/auth/login", {
      method: "POST",
      body: payload,
      skipAuthRefresh: true,
    });
    if (authStorage.isMobile && data.refresh_token) {
      await authStorage.setRefreshToken(data.refresh_token);
    }
    useAuthStore.getState().setSession(data.access_token, data.user);
    useThemeStore.getState().setTheme(data.user.preferred_theme);
    return data;
  },

  async register(payload: RegisterPayload): Promise<AuthTokenResponse> {
    const data = await apiRequest<AuthTokenResponse>("/auth/register", {
      method: "POST",
      body: payload,
      skipAuthRefresh: true,
    });
    if (authStorage.isMobile && data.refresh_token) {
      await authStorage.setRefreshToken(data.refresh_token);
    }
    useAuthStore.getState().setSession(data.access_token, data.user);
    useThemeStore.getState().setTheme(data.user.preferred_theme);
    return data;
  },

  async logout(): Promise<void> {
    try {
      const mobileRefresh = await authStorage.getRefreshToken();
      await apiRequest<{ message: string }>("/auth/logout", {
        method: "POST",
        body: authStorage.isMobile && mobileRefresh ? { refresh_token: mobileRefresh } : undefined,
        skipAuthRefresh: true,
      });
    } finally {
      await authStorage.clearRefreshToken();
      useAuthStore.getState().clearSession();
    }
  },

  async getMe(): Promise<UserPublic> {
    return apiRequest<UserPublic>("/auth/me", { method: "GET" });
  },

  async updateMe(payload: UserUpdatePayload): Promise<UserPublic> {
    const user = await apiRequest<UserPublic>("/auth/me", {
      method: "PATCH",
      body: payload,
    });
    useAuthStore.getState().setUser(user);
    return user;
  },
};

export const searchApi = {
  async search(query: string, limit = 15, signal?: AbortSignal): Promise<SearchResponse> {
    const params = new URLSearchParams({
      q: query.trim(),
      limit: String(limit),
    });
    return apiRequest<SearchResponse>(`/search?${params.toString()}`, {
      method: "GET",
      signal,
    });
  },
};

export interface MapSnapshotQuery {
  year: number;
  zoom?: number;
  bbox?: string;
  includeRoutes?: boolean;
  window?: number;
}

export const mapApi = {
  async getSnapshot(
    query: MapSnapshotQuery,
    signal?: AbortSignal,
  ): Promise<MapGeoJSONFeatureCollection> {
    const params = new URLSearchParams({
      year: String(query.year),
      zoom: String(query.zoom ?? 5),
      include_routes: String(query.includeRoutes ?? true),
      window: String(query.window ?? 10),
    });
    if (query.bbox) {
      params.set("bbox", query.bbox);
    }
    return apiRequest<MapGeoJSONFeatureCollection>(`/map/snapshot?${params.toString()}`, {
      method: "GET",
      signal,
    });
  },

  async compareYears(
    yearA: number,
    yearB: number,
    zoom = 5,
    signal?: AbortSignal,
  ): Promise<MapCompareResponse> {
    const params = new URLSearchParams({
      year_a: String(yearA),
      year_b: String(yearB),
      zoom: String(zoom),
    });
    return apiRequest<MapCompareResponse>(`/map/compare?${params.toString()}`, {
      method: "GET",
      signal,
    });
  },

  async getStateDetail(
    identifier: string,
    year?: number,
    signal?: AbortSignal,
  ): Promise<StateDetailResponse> {
    const params = new URLSearchParams();
    if (year !== undefined) {
      params.set("year", String(year));
    }
    const qs = params.toString();
    return apiRequest<StateDetailResponse>(
      `/states/${encodeURIComponent(identifier)}${qs ? `?${qs}` : ""}`,
      { method: "GET", signal },
    );
  },

  async getEventDetail(identifier: string, signal?: AbortSignal): Promise<EventDetailResponse> {
    return apiRequest<EventDetailResponse>(`/events/${encodeURIComponent(identifier)}`, {
      method: "GET",
      signal,
    });
  },

  async getTimelineMarkers(signal?: AbortSignal): Promise<TimelineMarkersResponse> {
    return apiRequest<TimelineMarkersResponse>("/timeline/markers", {
      method: "GET",
      signal,
    });
  },
};

export interface CauseEffectGraphQuery {
  yearFrom?: number;
  yearTo?: number;
  stateId?: string;
  eventType?: string;
  relationType?: string;
}

export const causeEffectsApi = {
  async getGraph(
    query: CauseEffectGraphQuery = {},
    signal?: AbortSignal,
  ): Promise<CauseEffectGraphResponse> {
    const params = new URLSearchParams();
    if (query.yearFrom !== undefined) params.set("year_from", String(query.yearFrom));
    if (query.yearTo !== undefined) params.set("year_to", String(query.yearTo));
    if (query.stateId) params.set("state_id", query.stateId);
    if (query.eventType) params.set("event_type", query.eventType);
    if (query.relationType) params.set("relation_type", query.relationType);
    const qs = params.toString();
    return apiRequest<CauseEffectGraphResponse>(`/cause-effects${qs ? `?${qs}` : ""}`, {
      method: "GET",
      signal,
    });
  },

  async getChain(
    eventId: string,
    depth = 2,
    signal?: AbortSignal,
  ): Promise<CauseEffectChainResponse> {
    const params = new URLSearchParams({ depth: String(depth) });
    return apiRequest<CauseEffectChainResponse>(
      `/cause-effects/chain/${encodeURIComponent(eventId)}?${params.toString()}`,
      { method: "GET", signal },
    );
  },
};

export const storyMapsApi = {
  async list(signal?: AbortSignal): Promise<StoryMapListResponse> {
    return apiRequest<StoryMapListResponse>("/story-maps", {
      method: "GET",
      signal,
    });
  },

  async getBySlug(slug: string, signal?: AbortSignal): Promise<StoryMapDetailResponse> {
    return apiRequest<StoryMapDetailResponse>(`/story-maps/${encodeURIComponent(slug)}`, {
      method: "GET",
      signal,
    });
  },
};

export const notebookApi = {
  async listItems(
    targetType?: NotebookTargetType,
    signal?: AbortSignal,
  ): Promise<NotebookListResponse> {
    const params = new URLSearchParams();
    if (targetType) {
      params.set("target_type", targetType);
    }
    const qs = params.toString();
    return apiRequest<NotebookListResponse>(`/notebook${qs ? `?${qs}` : ""}`, {
      method: "GET",
      signal,
    });
  },

  async createItem(payload: NotebookCreatePayload): Promise<NotebookItemResponse> {
    return apiRequest<NotebookItemResponse>("/notebook", {
      method: "POST",
      body: payload,
    });
  },

  async updateItem(
    noteId: string,
    payload: NotebookUpdatePayload,
  ): Promise<NotebookItemResponse> {
    return apiRequest<NotebookItemResponse>(`/notebook/${encodeURIComponent(noteId)}`, {
      method: "PATCH",
      body: payload,
    });
  },

  async deleteItem(noteId: string): Promise<void> {
    await apiRequest<void>(`/notebook/${encodeURIComponent(noteId)}`, {
      method: "DELETE",
    });
  },
};

export const quizzesApi = {
  async startSession(payload: QuizSessionCreatePayload): Promise<QuizSessionStartResponse> {
    return apiRequest<QuizSessionStartResponse>("/quizzes/sessions", {
      method: "POST",
      body: payload,
    });
  },

  async submitAnswer(
    sessionId: string,
    payload: QuizAnswerSubmitPayload,
  ): Promise<QuizAnswerFeedbackResponse> {
    return apiRequest<QuizAnswerFeedbackResponse>(
      `/quizzes/sessions/${encodeURIComponent(sessionId)}/answer`,
      {
        method: "POST",
        body: payload,
      },
    );
  },

  async completeSession(sessionId: string): Promise<QuizSessionCompleteResponse> {
    return apiRequest<QuizSessionCompleteResponse>(
      `/quizzes/sessions/${encodeURIComponent(sessionId)}/complete`,
      {
        method: "POST",
      },
    );
  },

  async getMyAnalytics(signal?: AbortSignal): Promise<QuizAnalyticsResponse> {
    return apiRequest<QuizAnalyticsResponse>("/quizzes/analytics/me", {
      method: "GET",
      signal,
    });
  },
};

async function fetchAuthorizedBlob(path: string): Promise<{ blob: Blob; filename: string | null }> {
  const execute = (token: string | null) =>
    fetch(`${API_BASE_URL}${path}`, {
      method: "GET",
      headers: buildHeaders(undefined, token),
      credentials: "include",
    });

  let response = await execute(useAuthStore.getState().accessToken);
  if (response.status === 401) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      response = await execute(refreshed);
    }
  }

  if (!response.ok) {
    const parsed = await parseJsonSafely(response);
    throw new ApiError(
      extractErrorMessage(parsed, "Dosya indirilirken bir hata oluştu."),
      response.status,
      parsed,
    );
  }

  const disposition = response.headers.get("content-disposition") ?? "";
  const match = /filename="?([^"]+)"?/i.exec(disposition);
  return {
    blob: await response.blob(),
    filename: match?.[1] ?? null,
  };
}

export const teacherApi = {
  async proposeQuestion(
    payload: TeacherQuestionCreatePayload,
  ): Promise<TeacherQuestionResponse> {
    return apiRequest<TeacherQuestionResponse>("/teacher/questions", {
      method: "POST",
      body: payload,
    });
  },

  async listQuestions(
    status?: QuestionStatus,
    signal?: AbortSignal,
  ): Promise<TeacherQuestionListResponse> {
    const params = new URLSearchParams();
    if (status) {
      params.set("status", status);
    }
    const qs = params.toString();
    return apiRequest<TeacherQuestionListResponse>(`/teacher/questions${qs ? `?${qs}` : ""}`, {
      method: "GET",
      signal,
    });
  },

  async createAssignment(
    payload: TeacherAssignmentCreatePayload,
  ): Promise<TeacherAssignmentResponse> {
    return apiRequest<TeacherAssignmentResponse>("/teacher/assignments", {
      method: "POST",
      body: payload,
    });
  },

  async listAssignments(signal?: AbortSignal): Promise<TeacherAssignmentListResponse> {
    return apiRequest<TeacherAssignmentListResponse>("/teacher/assignments", {
      method: "GET",
      signal,
    });
  },

  async getAssignmentReport(
    assignmentId: string,
    signal?: AbortSignal,
  ): Promise<TeacherAssignmentReportResponse> {
    return apiRequest<TeacherAssignmentReportResponse>(
      `/teacher/assignments/${encodeURIComponent(assignmentId)}/report`,
      { method: "GET", signal },
    );
  },

  async exportAssignmentCsv(assignmentId: string): Promise<{ blob: Blob; filename: string }> {
    const result = await fetchAuthorizedBlob(
      `/teacher/assignments/${encodeURIComponent(assignmentId)}/export.csv`,
    );
    return {
      blob: result.blob,
      filename: result.filename ?? `odev-raporu-${assignmentId.slice(0, 8)}.csv`,
    };
  },
};

export interface AdminUsersQuery {
  role?: UserRole;
  is_active?: boolean;
  search?: string;
  page?: number;
  page_size?: number;
}

export interface AdminAuditLogsQuery {
  action?: string;
  entity_type?: string;
  actor_user_id?: string;
  page?: number;
  page_size?: number;
}

export const adminApi = {
  async listPendingQuestions(
    page = 1,
    pageSize = 20,
    signal?: AbortSignal,
  ): Promise<AdminPendingQuestionListResponse> {
    const params = new URLSearchParams({
      page: String(page),
      page_size: String(pageSize),
    });
    return apiRequest<AdminPendingQuestionListResponse>(
      `/admin/questions/pending?${params.toString()}`,
      { method: "GET", signal },
    );
  },

  async reviewQuestion(
    questionId: string,
    payload: AdminQuestionReviewPayload,
  ): Promise<AdminPendingQuestionItem> {
    return apiRequest<AdminPendingQuestionItem>(
      `/admin/questions/${encodeURIComponent(questionId)}/review`,
      { method: "POST", body: payload },
    );
  },

  async listUsers(
    query: AdminUsersQuery = {},
    signal?: AbortSignal,
  ): Promise<AdminUserListResponse> {
    const params = new URLSearchParams();
    if (query.role) params.set("role", query.role);
    if (query.is_active !== undefined) params.set("is_active", String(query.is_active));
    if (query.search) params.set("search", query.search);
    if (query.page) params.set("page", String(query.page));
    if (query.page_size) params.set("page_size", String(query.page_size));
    const qs = params.toString();
    return apiRequest<AdminUserListResponse>(`/admin/users${qs ? `?${qs}` : ""}`, {
      method: "GET",
      signal,
    });
  },

  async updateUser(userId: string, payload: AdminUserUpdatePayload): Promise<AdminUserItem> {
    return apiRequest<AdminUserItem>(`/admin/users/${encodeURIComponent(userId)}`, {
      method: "PATCH",
      body: payload,
    });
  },

  async validateBorder(payload: BorderValidatePayload): Promise<BorderValidateResponse> {
    return apiRequest<BorderValidateResponse>("/admin/borders/validate", {
      method: "POST",
      body: payload,
    });
  },

  async importBorder(payload: BorderImportPayload): Promise<BorderImportResponse> {
    return apiRequest<BorderImportResponse>("/admin/borders/import", {
      method: "POST",
      body: payload,
    });
  },

  async listAuditLogs(
    query: AdminAuditLogsQuery = {},
    signal?: AbortSignal,
  ): Promise<AuditLogListResponse> {
    const params = new URLSearchParams();
    if (query.action) params.set("action", query.action);
    if (query.entity_type) params.set("entity_type", query.entity_type);
    if (query.actor_user_id) params.set("actor_user_id", query.actor_user_id);
    if (query.page) params.set("page", String(query.page));
    if (query.page_size) params.set("page_size", String(query.page_size));
    const qs = params.toString();
    return apiRequest<AuditLogListResponse>(`/admin/audit-logs${qs ? `?${qs}` : ""}`, {
      method: "GET",
      signal,
    });
  },

  async exportData(format: "json" | "geojson"): Promise<{ blob: Blob; filename: string }> {
    const result = await fetchAuthorizedBlob(`/admin/export?format=${format}`);
    return {
      blob: result.blob,
      filename: result.filename ?? `kronoharita-export.${format === "geojson" ? "geojson" : "json"}`,
    };
  },

  async createState(payload: StateCreatePayload): Promise<StateAdminResponse> {
    return apiRequest<StateAdminResponse>("/admin/states", { method: "POST", body: payload });
  },

  async updateState(
    stateId: string,
    payload: Partial<StateCreatePayload>,
  ): Promise<StateAdminResponse> {
    return apiRequest<StateAdminResponse>(`/admin/states/${encodeURIComponent(stateId)}`, {
      method: "PATCH",
      body: payload,
    });
  },

  async deleteState(stateId: string): Promise<DeleteEntityResponse> {
    return apiRequest<DeleteEntityResponse>(`/admin/states/${encodeURIComponent(stateId)}`, {
      method: "DELETE",
    });
  },

  async createRuler(payload: RulerCreatePayload): Promise<RulerAdminResponse> {
    return apiRequest<RulerAdminResponse>("/admin/rulers", { method: "POST", body: payload });
  },

  async updateRuler(
    rulerId: string,
    payload: Partial<RulerCreatePayload>,
  ): Promise<RulerAdminResponse> {
    return apiRequest<RulerAdminResponse>(`/admin/rulers/${encodeURIComponent(rulerId)}`, {
      method: "PATCH",
      body: payload,
    });
  },

  async deleteRuler(rulerId: string): Promise<DeleteEntityResponse> {
    return apiRequest<DeleteEntityResponse>(`/admin/rulers/${encodeURIComponent(rulerId)}`, {
      method: "DELETE",
    });
  },

  async createEvent(payload: EventCreatePayload): Promise<EventAdminResponse> {
    return apiRequest<EventAdminResponse>("/admin/events", { method: "POST", body: payload });
  },

  async updateEvent(
    eventId: string,
    payload: Partial<EventCreatePayload>,
  ): Promise<EventAdminResponse> {
    return apiRequest<EventAdminResponse>(`/admin/events/${encodeURIComponent(eventId)}`, {
      method: "PATCH",
      body: payload,
    });
  },

  async deleteEvent(eventId: string): Promise<DeleteEntityResponse> {
    return apiRequest<DeleteEntityResponse>(`/admin/events/${encodeURIComponent(eventId)}`, {
      method: "DELETE",
    });
  },

  async createRoute(payload: RouteCreatePayload): Promise<RouteAdminResponse> {
    return apiRequest<RouteAdminResponse>("/admin/routes", { method: "POST", body: payload });
  },

  async updateRoute(
    routeId: string,
    payload: Partial<RouteCreatePayload>,
  ): Promise<RouteAdminResponse> {
    return apiRequest<RouteAdminResponse>(`/admin/routes/${encodeURIComponent(routeId)}`, {
      method: "PATCH",
      body: payload,
    });
  },

  async deleteRoute(routeId: string): Promise<DeleteEntityResponse> {
    return apiRequest<DeleteEntityResponse>(`/admin/routes/${encodeURIComponent(routeId)}`, {
      method: "DELETE",
    });
  },

  async createStoryMap(payload: StoryMapCreatePayload): Promise<StoryMapAdminResponse> {
    return apiRequest<StoryMapAdminResponse>("/admin/story-maps", {
      method: "POST",
      body: payload,
    });
  },

  async updateStoryMap(
    storyMapId: string,
    payload: Partial<StoryMapCreatePayload>,
  ): Promise<StoryMapAdminResponse> {
    return apiRequest<StoryMapAdminResponse>(
      `/admin/story-maps/${encodeURIComponent(storyMapId)}`,
      { method: "PATCH", body: payload },
    );
  },

  async deleteStoryMap(storyMapId: string): Promise<DeleteEntityResponse> {
    return apiRequest<DeleteEntityResponse>(
      `/admin/story-maps/${encodeURIComponent(storyMapId)}`,
      { method: "DELETE" },
    );
  },

  async createStoryStep(
    storyMapId: string,
    payload: StoryStepCreatePayload,
  ): Promise<StoryStepAdminResponse> {
    return apiRequest<StoryStepAdminResponse>(
      `/admin/story-maps/${encodeURIComponent(storyMapId)}/steps`,
      { method: "POST", body: payload },
    );
  },
};

