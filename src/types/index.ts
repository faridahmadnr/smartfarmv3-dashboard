// API Response Types matching FastAPI backend

export type UserRole = 'admin' | 'owner' | 'peternak';

export type BackendRole = 'admin' | 'pemilik' | 'peternak';

export interface User {
    id: string;
    email: string;
    username: string;
    full_name: string;
    phone?: string;
    role: UserRole;
    is_active: boolean;
    pemilik_id?: string;
    pemilik?: {
        id: string;
        full_name: string;
    };
    created_by_id?: string;
    created_at: string;
    updated_at: string;
}

export interface LoginUserInfo {
    id: string;
    email: string;
    username: string;
    full_name: string;
    role: BackendRole;
    pemilik_id?: string;
}

export interface LoginResponse {
    user: LoginUserInfo;
    access_token: string;
    refresh_token: string;
    token_type: string;
    expires_in: number;
}

export interface TokenResponse {
    access_token: string;
    refresh_token: string;
    token_type: string;
    expires_in: number;
}

export interface Kandang {
    id: string;
    nama: string;
    kode: string;
    lokasi?: string;
    kapasitas?: number;
    panjang?: number;
    lebar?: number;
    luas?: number;
    tipe_kandang?: "Closed House" | "Open House" | string;
    deskripsi?: string;
    is_active: boolean;
    pemilik_id: string;
    pemilik_name?: string;
    created_at: string;
    updated_at: string;
}

export interface SensorData {
    id: string;
    kandang_id: string;
    timestamp: string;
    hari_ke: number;
    suhu: number;
    kelembaban: number;
    amoniak: number;
    pakan?: number;
    minum?: number;
    bobot?: number;
    populasi?: number;
    death: number;
    recorded_by?: string;
    created_at: string;
    updated_at: string;
}

export interface Notification {
    id: string;
    user_id: string;
    kandang_id?: string;
    type: string;
    title: string;
    message: string;
    data?: string;
    is_read: boolean;
    read_at?: string;
    created_at: string;
}

export interface PredictionResult {
    classification?: {
        result: string;
        confidence: number;
    };
    forecasting?: {
        predicted_deaths: number;
    };
}

export interface DeathReport {
    id: string;
    kandang_id: string;
    count: number;
    notes?: string;
    timestamp: string;
    reported_by?: string;
    created_at: string;
}

export interface DailyLog {
    id: string;
    kandang_id: string;
    date: string;
    hari_ke?: number | null;
    pakan?: number;
    minum?: number;
    populasi?: number;
    bobot?: number;
    notes?: string;
    recorded_by?: string;
    created_at: string;
    updated_at: string;
}

// API Response wrapper
export interface ApiResponse<T> {
    success: boolean;
    message: string;
    data?: T;
    errors?: Record<string, string[]>;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
    total: number;
    page: number;
    per_page: number;
    pages: number;
}

// Peternak Management Types for Pemilik (Owner)
export interface Peternak {
    id: string;
    email: string;
    username: string;
    full_name: string;
    phone?: string | null;
    role: "peternak";
    is_active: boolean;
    pemilik_id: string;
    created_by_id?: string;
    created_at: string;
    updated_at: string;
}

export interface PeternakCreatePayload {
    email: string;
    username: string;
    full_name: string;
    phone?: string;
    password: string;
}

export interface PeternakUpdatePayload {
    email?: string;
    username?: string;
    full_name?: string;
    phone?: string;
    is_active?: boolean;
}

export interface PeternakListParams {
    page?: number;
    per_page?: number;
    is_active?: boolean;
    search?: string;
}

export interface PaginationMeta {
    page: number;
    per_page: number;
    total: number;
    total_pages: number;
}

export interface PeternakListResponse {
    success: boolean;
    message: string;
    data: Peternak[];
    meta?: PaginationMeta;
    errors?: string[] | null;
}

