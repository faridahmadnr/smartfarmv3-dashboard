import {
    ApiResponse,
    Peternak,
    PeternakCreatePayload,
    PeternakUpdatePayload,
    PeternakListParams,
    PeternakListResponse,
} from "@/types";
import { getSession } from "next-auth/react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
const API_PREFIX = process.env.NEXT_PUBLIC_API_PREFIX || "/api/v1";

export class ApiError extends Error {
    status: number;
    data: unknown;
    errors?: string[];

    constructor(message: string, status: number, data?: unknown, errors?: string[]) {
        super(message);
        this.name = "ApiError";
        this.status = status;
        this.data = data;
        this.errors = errors;
    }
}

interface FetchOptions extends RequestInit {
    token?: string;
}

async function fetchWithAuth<T>(
    endpoint: string,
    options: FetchOptions = {}
): Promise<ApiResponse<T>> {
    const { token, ...fetchOptions } = options;

    let authToken = token;

    // Get token from session if not provided
    if (!authToken && typeof window !== "undefined") {
        const session = await getSession();
        // If session is in error state, abort silently — overlay will handle redirect
        if (session?.error === "RefreshAccessTokenError") {
            throw new Error("SESSION_EXPIRED");
        }
        authToken = session?.accessToken;
    }

    const headers: HeadersInit = {
        "Content-Type": "application/json",
        ...(authToken && { Authorization: `Bearer ${authToken}` }),
        ...fetchOptions.headers,
    };

    const res = await fetch(`${API_URL}${endpoint}`, {
        ...fetchOptions,
        headers,
    });

    const data = await res.json().catch(() => null);

    if (res.status === 401) {
        if (typeof window !== "undefined") {
            window.dispatchEvent(new Event("session-expired"));
        }
        throw new Error("SESSION_EXPIRED");
    }

    if (!res.ok) {
        let message = "API request failed";
        let errors: string[] | undefined;

        if (typeof data?.detail === "string") {
            message = data.detail;
        } else if (Array.isArray(data?.detail)) {
            // FastAPI RequestValidationError structure: [{loc, msg, type}]
            const detailArray = data.detail as Array<{ loc?: unknown[]; msg?: string }>;
            const errList: string[] = detailArray.map((d) => {
                const loc = Array.isArray(d.loc) ? d.loc.slice(1).join(".") : "";
                return loc ? `${loc}: ${d.msg}` : (d.msg || JSON.stringify(d));
            });
            errors = errList;
            message = errList.join(", ") || "Validation error";
        } else if (data?.message) {
            message = data.message;
            if (Array.isArray(data?.errors) && data.errors.length > 0) {
                errors = data.errors;
                message = `${data.message}: ${data.errors.join(", ")}`;
            }
        }
        throw new ApiError(message, res.status, data, errors);
    }

    return data;
}

// Auth API
export const authApi = {
    login: async (username: string, password: string) => {
        return fetchWithAuth<{
            user: {
                id: string;
                email: string;
                username: string;
                full_name: string;
                role: string;
                pemilik_id?: string;
            };
            access_token: string;
            refresh_token: string;
            expires_in: number;
        }>(`${API_PREFIX}/auth/login`, {
            method: "POST",
            body: JSON.stringify({ username, password }),
        });
    },

    me: async (token?: string) => {
        return fetchWithAuth<{
            id: string;
            email: string;
            username: string;
            full_name: string;
            role: string;
        }>(`${API_PREFIX}/auth/me`, { token });
    },

    updateProfile: async (data: { full_name?: string; phone?: string }, token?: string) => {
        return fetchWithAuth(`${API_PREFIX}/auth/me`, {
            method: "PATCH",
            body: JSON.stringify(data),
            token,
        });
    },

    changePassword: async (
        oldPassword: string,
        newPassword: string,
        confirmPassword: string,
        token?: string
    ) => {
        return fetchWithAuth(`${API_PREFIX}/auth/change-password`, {
            method: "POST",
            body: JSON.stringify({
                old_password: oldPassword,
                new_password: newPassword,
                confirm_password: confirmPassword,
            }),
            token,
        });
    },

    logout: async (token?: string) => {
        return fetchWithAuth(`${API_PREFIX}/auth/logout`, {
            method: "POST",
            token,
        });
    },
};

// Users API
export const usersApi = {
    list: async (params?: {
        page?: number;
        per_page?: number;
        role?: string;
        pemilik_id?: string;
        is_active?: boolean;
        search?: string;
    }, token?: string) => {
        const searchParams = new URLSearchParams();
        if (params?.page) searchParams.set("page", params.page.toString());
        if (params?.per_page) searchParams.set("per_page", params.per_page.toString());
        if (params?.role) searchParams.set("role", params.role);
        if (params?.pemilik_id) searchParams.set("pemilik_id", params.pemilik_id);
        if (params?.is_active !== undefined) searchParams.set("is_active", params.is_active.toString());
        if (params?.search) searchParams.set("search", params.search);

        const query = searchParams.toString();
        return fetchWithAuth(`${API_PREFIX}/users${query ? `?${query}` : ""}`, { token });
    },

    get: async (id: string, token?: string) => {
        return fetchWithAuth(`${API_PREFIX}/users/${id}`, { token });
    },

    create: async (userData: {
        email: string;
        username: string;
        full_name: string;
        phone?: string;
        password: string;
        role: string;
        pemilik_id?: string;
    }, token?: string) => {
        return fetchWithAuth(`${API_PREFIX}/users`, {
            method: "POST",
            body: JSON.stringify(userData),
            token,
        });
    },

    update: async (id: string, userData: {
        email?: string;
        username?: string;
        full_name?: string;
        phone?: string;
        is_active?: boolean;
        pemilik_id?: string;
    }, token?: string) => {
        return fetchWithAuth(`${API_PREFIX}/users/${id}`, {
            method: "PUT",
            body: JSON.stringify(userData),
            token,
        });
    },

    delete: async (id: string, token?: string) => {
        return fetchWithAuth(`${API_PREFIX}/users/${id}`, {
            method: "DELETE",
            token,
        });
    },

};

// Kandang API
export const kandangApi = {
    getMe: async (token?: string) => {
        return fetchWithAuth(`${API_PREFIX}/kandangs/me`, { token });
    },

    list: async (params?: {
        page?: number;
        per_page?: number;
    }, token?: string) => {
        const searchParams = new URLSearchParams();
        if (params?.page) searchParams.set("page", params.page.toString());
        if (params?.per_page) searchParams.set("per_page", params.per_page.toString());

        const query = searchParams.toString();
        return fetchWithAuth(`${API_PREFIX}/kandangs${query ? `?${query}` : ""}`, { token });
    },

    get: async (id: string, token?: string) => {
        return fetchWithAuth(`${API_PREFIX}/kandangs/${id}`, { token });
    },

    create: async (kandangData: {
        nama: string;
        kode: string;
        lokasi?: string;
        kapasitas?: number;
        panjang?: number;
        lebar?: number;
        luas?: number;
        tipe_kandang?: string;
        deskripsi?: string;
        pemilik_id?: string;
    }, token?: string) => {
        return fetchWithAuth(`${API_PREFIX}/kandangs`, {
            method: "POST",
            body: JSON.stringify(kandangData),
            token,
        });
    },

    update: async (id: string, kandangData: {
        nama?: string;
        lokasi?: string;
        kapasitas?: number;
        panjang?: number;
        lebar?: number;
        luas?: number;
        tipe_kandang?: string;
        deskripsi?: string;
        is_active?: boolean;
        tanggal_mulai_siklus?: string;
    }, token?: string) => {
        return fetchWithAuth(`${API_PREFIX}/kandangs/${id}`, {
            method: "PUT",
            body: JSON.stringify(kandangData),
            token,
        });
    },

    delete: async (id: string, token?: string) => {
        return fetchWithAuth(`${API_PREFIX}/kandangs/${id}`, {
            method: "DELETE",
            token,
        });
    },
};

// Sensor Data API
export const sensorDataApi = {
    list: async (params?: {
        page?: number;
        page_size?: number;
        start_date?: string;
        end_date?: string;
        kandang_id?: string;
    }, token?: string) => {
        const searchParams = new URLSearchParams();
        if (params?.page) searchParams.set("page", params.page.toString());
        if (params?.page_size) searchParams.set("page_size", params.page_size.toString());
        if (params?.start_date) searchParams.set("start_time", params.start_date);
        if (params?.end_date) searchParams.set("end_time", params.end_date);
        if (params?.kandang_id) searchParams.set("kandang_id", params.kandang_id);

        const query = searchParams.toString();
        return fetchWithAuth(`${API_PREFIX}/sensor-data${query ? `?${query}` : ""}`, { token });
    },

    get: async (id: string, token?: string) => {
        return fetchWithAuth(`${API_PREFIX}/sensor-data/${id}`, { token });
    },

    create: async (sensorData: {
        timestamp: string;
        hari_ke: number;
        suhu: number;
        kelembaban: number;
        amoniak: number;
        pakan?: number;
        minum?: number;
        bobot?: number;
        populasi?: number;
        death?: number;
    }, kandangId?: string, token?: string) => {
        const query = kandangId ? `?kandang_id=${encodeURIComponent(kandangId)}` : "";
        return fetchWithAuth(`${API_PREFIX}/sensor-data${query}`, {
            method: "POST",
            body: JSON.stringify(sensorData),
            token,
        });
    },

    updateManual: async (id: string, data: {
        pakan?: number;
        minum?: number;
        bobot?: number;
        populasi?: number;
        death?: number;
    }, token?: string) => {
        return fetchWithAuth(`${API_PREFIX}/sensor-data/${id}/manual`, {
            method: "PUT",
            body: JSON.stringify(data),
            token,
        });
    },

    getLatest: async (limit?: number, token?: string) => {
        const searchParams = new URLSearchParams();
        if (limit) searchParams.set("limit", limit.toString());
        const query = searchParams.toString();
        return fetchWithAuth(`${API_PREFIX}/sensor-data/latest${query ? `?${query}` : ""}`, { token });
    },

    getStats: async (hours?: number, token?: string) => {
        const searchParams = new URLSearchParams();
        if (hours) searchParams.set("hours", hours.toString());
        const query = searchParams.toString();
        return fetchWithAuth(`${API_PREFIX}/sensor-data/stats${query ? `?${query}` : ""}`, { token });
    },

    exportCsv: async (params?: { start_time?: string; end_time?: string; kandang_id?: string }, token?: string) => {
        const searchParams = new URLSearchParams();
        if (params?.start_time) searchParams.set("start_time", params.start_time);
        if (params?.end_time) searchParams.set("end_time", params.end_time);
        if (params?.kandang_id) searchParams.set("kandang_id", params.kandang_id);
        const query = searchParams.toString();

        let authToken = token;
        if (!authToken && typeof window !== "undefined") {
            const session = await getSession();
            authToken = session?.accessToken;
        }

        const res = await fetch(`${API_URL}${API_PREFIX}/sensor-data/export/csv${query ? `?${query}` : ""}`, {
            headers: {
                ...(authToken && { Authorization: `Bearer ${authToken}` }),
            },
        });
        if (!res.ok) throw new Error("Gagal mengunduh CSV sensor");
        return await res.blob();
    },
};

// Predictions API
export const predictionsApi = {
    getModels: async (token?: string) => {
        return fetchWithAuth(`${API_PREFIX}/predictions/models`, { token });
    },

    reloadModels: async (token?: string) => {
        return fetchWithAuth(`${API_PREFIX}/predictions/load-models`, {
            method: "POST",
            token,
        });
    },

    getHistory: async (params?: {
        type?: string;
        page?: number;
        page_size?: number;
        sort_by?: string;
        sort_order?: "asc" | "desc";
        start_date?: string;
        end_date?: string;
    }, token?: string) => {
        const searchParams = new URLSearchParams();
        if (params?.type) searchParams.set("type", params.type);
        if (params?.page) searchParams.set("page", params.page.toString());
        if (params?.page_size) searchParams.set("page_size", params.page_size.toString());
        if (params?.sort_by) searchParams.set("sort_by", params.sort_by);
        if (params?.sort_order) searchParams.set("sort_order", params.sort_order);
        if (params?.start_date) searchParams.set("start_date", params.start_date);
        if (params?.end_date) searchParams.set("end_date", params.end_date);
        const query = searchParams.toString();
        return fetchWithAuth(`${API_PREFIX}/predictions/history${query ? `?${query}` : ""}`, { token });
    },

    getSummary: async (params?: { start_date?: string; end_date?: string }, token?: string) => {
        const searchParams = new URLSearchParams();
        if (params?.start_date) searchParams.set("start_date", params.start_date);
        if (params?.end_date) searchParams.set("end_date", params.end_date);
        const query = searchParams.toString();
        return fetchWithAuth(`${API_PREFIX}/predictions/summary${query ? `?${query}` : ""}`, { token });
    },
};

// Notifications API
export const notificationsApi = {
    list: async (params?: {
        unread_only?: boolean;
        limit?: number;
        page?: number;
        kandang_id?: string;
    }, token?: string) => {
        const searchParams = new URLSearchParams();
        if (params?.unread_only) searchParams.set("unread_only", "true");
        if (params?.limit) searchParams.set("limit", params.limit.toString());
        if (params?.page) searchParams.set("page", params.page.toString());
        if (params?.kandang_id) searchParams.set("kandang_id", params.kandang_id);

        const query = searchParams.toString();
        return fetchWithAuth(`${API_PREFIX}/notifications${query ? `?${query}` : ""}`, { token });
    },

    getUnreadCount: async (token?: string) => {
        return fetchWithAuth(`${API_PREFIX}/notifications/unread-count`, { token });
    },

    markAsRead: async (id: string, token?: string) => {
        return fetchWithAuth(`${API_PREFIX}/notifications/${id}/read`, {
            method: "PUT",
            token,
        });
    },

    markAllAsRead: async (token?: string) => {
        return fetchWithAuth(`${API_PREFIX}/notifications/read-all`, {
            method: "PUT",
            token,
        });
    },
};

// Activity Logs API
export const activityLogsApi = {
    list: async (params?: {
        page?: number;
        per_page?: number;
        user_id?: string;
        action?: string;
        resource?: string;
        platform?: string;
        start_date?: string;
        end_date?: string;
    }, token?: string) => {
        const searchParams = new URLSearchParams();
        if (params?.page) searchParams.set("page", params.page.toString());
        if (params?.per_page) searchParams.set("per_page", params.per_page.toString());
        if (params?.user_id) searchParams.set("user_id", params.user_id);
        if (params?.action) searchParams.set("action", params.action);
        if (params?.resource) searchParams.set("resource", params.resource);
        if (params?.platform) searchParams.set("platform", params.platform);
        if (params?.start_date) searchParams.set("start_date", params.start_date);
        if (params?.end_date) searchParams.set("end_date", params.end_date);

        const query = searchParams.toString();
        return fetchWithAuth(`${API_PREFIX}/activity-logs${query ? `?${query}` : ""}`, { token });
    },

    getMyLogs: async (params?: {
        page?: number;
        per_page?: number;
    }, token?: string) => {
        const searchParams = new URLSearchParams();
        if (params?.page) searchParams.set("page", params.page.toString());
        if (params?.per_page) searchParams.set("per_page", params.per_page.toString());

        const query = searchParams.toString();
        return fetchWithAuth(`${API_PREFIX}/activity-logs/me${query ? `?${query}` : ""}`, { token });
    },
};

// Death Reports API
export const deathReportsApi = {
    report: async (data: { count: number; notes?: string; timestamp?: string; kandang_id?: string }, token?: string) => {
        const searchParams = new URLSearchParams();
        if (data.kandang_id) searchParams.set("kandang_id", data.kandang_id);
        const query = searchParams.toString();
        const body = { ...data };
        delete body.kandang_id;
        return fetchWithAuth(`${API_PREFIX}/death-reports${query ? `?${query}` : ""}`, {
            method: "POST",
            body: JSON.stringify(body),
            token,
        });
    },

    list: async (params?: { page?: number; per_page?: number; kandang_id?: string }, token?: string) => {
        const searchParams = new URLSearchParams();
        if (params?.page) searchParams.set("page", params.page.toString());
        if (params?.per_page) searchParams.set("per_page", params.per_page.toString());
        if (params?.kandang_id) searchParams.set("kandang_id", params.kandang_id);
        const query = searchParams.toString();
        return fetchWithAuth(`${API_PREFIX}/death-reports${query ? `?${query}` : ""}`, { token });
    },

    getTodayTotal: async (kandang_id?: string, token?: string) => {
        const searchParams = new URLSearchParams();
        if (kandang_id) searchParams.set("kandang_id", kandang_id);
        const query = searchParams.toString();
        return fetchWithAuth(`${API_PREFIX}/death-reports/today-total${query ? `?${query}` : ""}`, { token });
    },

    update: async (id: string, data: { count?: number; notes?: string; timestamp?: string }, token?: string, kandang_id?: string) => {
        const searchParams = new URLSearchParams();
        if (kandang_id) searchParams.set("kandang_id", kandang_id);
        const query = searchParams.toString();
        return fetchWithAuth(`${API_PREFIX}/death-reports/${id}${query ? `?${query}` : ""}`, {
            method: "PUT",
            body: JSON.stringify(data),
            token,
        });
    },

    delete: async (id: string, token?: string, kandang_id?: string) => {
        const searchParams = new URLSearchParams();
        if (kandang_id) searchParams.set("kandang_id", kandang_id);
        const query = searchParams.toString();
        return fetchWithAuth(`${API_PREFIX}/death-reports/${id}${query ? `?${query}` : ""}`, {
            method: "DELETE",
            token,
        });
    },
};

// Daily Logs API
export const dailyLogsApi = {
    save: async (data: {
        date?: string;
        pakan?: number;
        minum?: number;
        populasi?: number;
        bobot?: number;
        notes?: string;
        kandang_id?: string;
    }, token?: string) => {
        const searchParams = new URLSearchParams();
        if (data.kandang_id) searchParams.set("kandang_id", data.kandang_id);
        const query = searchParams.toString();
        const body = { ...data };
        delete body.kandang_id;
        return fetchWithAuth(`${API_PREFIX}/daily-logs${query ? `?${query}` : ""}`, {
            method: "POST",
            body: JSON.stringify(body),
            token,
        });
    },

    getToday: async (kandang_id?: string, token?: string) => {
        const searchParams = new URLSearchParams();
        if (kandang_id) searchParams.set("kandang_id", kandang_id);
        const query = searchParams.toString();
        return fetchWithAuth(`${API_PREFIX}/daily-logs/today${query ? `?${query}` : ""}`, { token });
    },

    list: async (params?: { page?: number; per_page?: number; start_date?: string; end_date?: string; kandang_id?: string }, token?: string) => {
        const searchParams = new URLSearchParams();
        if (params?.page) searchParams.set("page", params.page.toString());
        if (params?.per_page) searchParams.set("per_page", params.per_page.toString());
        if (params?.start_date) searchParams.set("start_date", params.start_date);
        if (params?.end_date) searchParams.set("end_date", params.end_date);
        if (params?.kandang_id) searchParams.set("kandang_id", params.kandang_id);
        const query = searchParams.toString();
        return fetchWithAuth(`${API_PREFIX}/daily-logs${query ? `?${query}` : ""}`, { token });
    },

    update: async (id: string, data: { date?: string; pakan?: number; minum?: number; populasi?: number; bobot?: number; notes?: string }, token?: string, kandang_id?: string) => {
        const searchParams = new URLSearchParams();
        if (kandang_id) searchParams.set("kandang_id", kandang_id);
        const query = searchParams.toString();
        return fetchWithAuth(`${API_PREFIX}/daily-logs/${id}${query ? `?${query}` : ""}`, {
            method: "PUT",
            body: JSON.stringify(data),
            token,
        });
    },

    delete: async (id: string, token?: string, kandang_id?: string) => {
        const searchParams = new URLSearchParams();
        if (kandang_id) searchParams.set("kandang_id", kandang_id);
        const query = searchParams.toString();
        return fetchWithAuth(`${API_PREFIX}/daily-logs/${id}${query ? `?${query}` : ""}`, {
            method: "DELETE",
            token,
        });
    },

    exportCsv: async (params?: { start_date?: string; end_date?: string; kandang_id?: string }, token?: string) => {
        const searchParams = new URLSearchParams();
        if (params?.start_date) searchParams.set("start_date", params.start_date);
        if (params?.end_date) searchParams.set("end_date", params.end_date);
        if (params?.kandang_id) searchParams.set("kandang_id", params.kandang_id);
        const query = searchParams.toString();

        let authToken = token;
        if (!authToken && typeof window !== "undefined") {
            const session = await getSession();
            authToken = session?.accessToken;
        }

        const res = await fetch(`${API_URL}${API_PREFIX}/daily-logs/export/csv${query ? `?${query}` : ""}`, {
            headers: {
                ...(authToken && { Authorization: `Bearer ${authToken}` }),
            },
        });
        if (!res.ok) throw new Error("Gagal mengunduh CSV log harian");
        return await res.blob();
    },
};

// Pemilik - Peternak Management API
export const pemilikApi = {
    listPeternak: async (params?: PeternakListParams, token?: string): Promise<PeternakListResponse> => {
        const searchParams = new URLSearchParams();
        if (params?.page) searchParams.set("page", params.page.toString());
        if (params?.per_page) searchParams.set("per_page", params.per_page.toString());
        if (params?.is_active !== undefined) searchParams.set("is_active", params.is_active.toString());
        if (params?.search) searchParams.set("search", params.search.trim());

        const query = searchParams.toString();
        const res = await fetchWithAuth<Peternak[]>(
            `${API_PREFIX}/pemilik/peternak${query ? `?${query}` : ""}`,
            { token }
        );
        return res as unknown as PeternakListResponse;
    },

    createPeternak: async (data: PeternakCreatePayload, token?: string) => {
        return fetchWithAuth<Peternak>(`${API_PREFIX}/pemilik/peternak`, {
            method: "POST",
            body: JSON.stringify(data),
            token,
        });
    },

    getPeternak: async (id: string, token?: string) => {
        return fetchWithAuth<Peternak>(`${API_PREFIX}/pemilik/peternak/${id}`, { token });
    },

    updatePeternak: async (id: string, data: PeternakUpdatePayload, token?: string) => {
        return fetchWithAuth<Peternak>(`${API_PREFIX}/pemilik/peternak/${id}`, {
            method: "PUT",
            body: JSON.stringify(data),
            token,
        });
    },

    deactivatePeternak: async (id: string, token?: string) => {
        return fetchWithAuth<{ id: string; is_active: boolean }>(`${API_PREFIX}/pemilik/peternak/${id}`, {
            method: "DELETE",
            token,
        });
    },

    reactivatePeternak: async (id: string, token?: string) => {
        return fetchWithAuth<Peternak>(`${API_PREFIX}/pemilik/peternak/${id}`, {
            method: "PUT",
            body: JSON.stringify({ is_active: true }),
            token,
        });
    },
};

// WebSocket URL helper
export const getNotificationWsUrl = (token: string) => {
    const wsBase = API_URL.replace(/^http/, "ws");
    return `${wsBase}${API_PREFIX}/notifications/ws?token=${token}`;
};
