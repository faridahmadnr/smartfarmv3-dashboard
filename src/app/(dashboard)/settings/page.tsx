"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Toast, useToast } from "@/components/ui/toast";
import { authApi, kandangApi } from "@/lib/api";
import { useMyActivityLogs, useMyKandang, ActivityLog } from "@/hooks/useApi";
import { useTheme, Theme } from "@/components/providers/theme-provider";
import { useRole } from "@/hooks/useRole";
import { cn } from "@/lib/utils";

function getErrorMessage(error: unknown, fallback: string): string {
    return error instanceof Error && error.message ? error.message : fallback;
}

export default function SettingsPage() {
    const { data: session, status } = useSession();
    const { toast, show: showToast, hide: hideToast } = useToast();
    const { theme, setTheme } = useTheme();

    const themes: { id: Theme; name: string; desc: string; preview: React.ReactNode }[] = [
        {
            id: "green",
            name: "Hijau",
            desc: "Tema default",
            preview: (
                <div className="flex h-10 rounded overflow-hidden">
                    <div className="w-8 bg-green-700 flex flex-col gap-1 p-1">
                        <div className="h-1 bg-green-500 rounded" />
                        <div className="h-1 bg-green-500/60 rounded" />
                        <div className="h-1 bg-green-500/60 rounded" />
                    </div>
                    <div className="flex-1 bg-gray-100 p-1 space-y-1">
                        <div className="h-2 bg-white rounded shadow-sm" />
                        <div className="h-2 bg-white rounded shadow-sm w-3/4" />
                    </div>
                </div>
            ),
        },
        {
            id: "blue",
            name: "Biru",
            desc: "Aksen biru elegan",
            preview: (
                <div className="flex h-10 rounded overflow-hidden">
                    <div className="w-8 bg-blue-700 flex flex-col gap-1 p-1">
                        <div className="h-1 bg-blue-400 rounded" />
                        <div className="h-1 bg-blue-400/60 rounded" />
                        <div className="h-1 bg-blue-400/60 rounded" />
                    </div>
                    <div className="flex-1 bg-gray-100 p-1 space-y-1">
                        <div className="h-2 bg-white rounded shadow-sm" />
                        <div className="h-2 bg-white rounded shadow-sm w-3/4" />
                    </div>
                </div>
            ),
        },
        {
            id: "dark",
            name: "Gelap",
            desc: "Mode malam",
            preview: (
                <div className="flex h-10 rounded overflow-hidden">
                    <div className="w-8 bg-slate-800 flex flex-col gap-1 p-1">
                        <div className="h-1 bg-green-400 rounded" />
                        <div className="h-1 bg-slate-600 rounded" />
                        <div className="h-1 bg-slate-600 rounded" />
                    </div>
                    <div className="flex-1 bg-slate-900 p-1 space-y-1">
                        <div className="h-2 bg-slate-700 rounded" />
                        <div className="h-2 bg-slate-700 rounded w-3/4" />
                    </div>
                </div>
            ),
        },
    ];

    const [passwordData, setPasswordData] = useState({
        current_password: "",
        new_password: "",
        confirm_password: "",
    });
    const [passwordError, setPasswordError] = useState("");
    const [changingPassword, setChangingPassword] = useState(false);

    const [phoneInput, setPhoneInput] = useState("");
    const [savingPhone, setSavingPhone] = useState(false);

    const { isOwner, isAdmin } = useRole();
    const { data: kandang, refetch: refetchKandang } = useMyKandang();
    const [kandangForm, setKandangForm] = useState({
        nama: "",
        lokasi: "",
        kapasitas: "",
        deskripsi: "",
        tipe_kandang: "Closed House",
        panjang: "",
        lebar: "",
    });
    const [savingKandang, setSavingKandang] = useState(false);
    const [kandangError, setKandangError] = useState("");

    useEffect(() => {
        if (kandang) {
            setKandangForm({
                nama: kandang.nama ?? "",
                lokasi: kandang.lokasi ?? "",
                kapasitas: kandang.kapasitas != null ? String(kandang.kapasitas) : "",
                deskripsi: kandang.deskripsi ?? "",
                tipe_kandang: kandang.tipe_kandang || "Closed House",
                panjang: kandang.panjang != null ? String(kandang.panjang) : "",
                lebar: kandang.lebar != null ? String(kandang.lebar) : "",
            });
        }
    }, [kandang]);

    const handleKandangSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!kandang?.id) return;
        setSavingKandang(true);
        setKandangError("");
        try {
            const p = parseFloat(kandangForm.panjang) || 0;
            const l = parseFloat(kandangForm.lebar) || 0;
            await kandangApi.update(kandang.id, {
                nama: kandangForm.nama || undefined,
                lokasi: kandangForm.lokasi || undefined,
                kapasitas: kandangForm.kapasitas ? parseInt(kandangForm.kapasitas) : undefined,
                deskripsi: kandangForm.deskripsi || undefined,
                tipe_kandang: kandangForm.tipe_kandang || "Closed House",
                panjang: p > 0 ? p : undefined,
                lebar: l > 0 ? l : undefined,
                luas: p > 0 && l > 0 ? Math.round(p * l * 100) / 100 : undefined,
            }, session?.accessToken as string);
            showToast("Informasi kandang berhasil disimpan");
            refetchKandang();
        } catch (err) {
            setKandangError(getErrorMessage(err, "Gagal menyimpan informasi kandang"));
        } finally {
            setSavingKandang(false);
        }
    };

    const { data: myLogsData, loading: loadingLogs } = useMyActivityLogs({ per_page: 5 });

    useEffect(() => {
        if (session?.accessToken) {
            authApi.me(session.accessToken as string).then((res) => {
                const payload = res as unknown as { data?: { phone?: string }; phone?: string };
                setPhoneInput(payload?.data?.phone ?? payload?.phone ?? "");
            }).catch(() => {});
        }
    }, [session?.accessToken]);

    const handlePhoneSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSavingPhone(true);
        try {
            await authApi.updateProfile({ phone: phoneInput }, session?.accessToken as string);
            showToast("Nomor WhatsApp berhasil disimpan");
        } catch (err) {
            showToast(getErrorMessage(err, "Gagal menyimpan nomor"), "error");
        } finally {
            setSavingPhone(false);
        }
    };

    const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setPasswordData({ ...passwordData, [e.target.name]: e.target.value });
        setPasswordError("");
    };

    const handlePasswordSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setPasswordError("");

        if (passwordData.new_password !== passwordData.confirm_password) {
            setPasswordError("Password baru tidak cocok");
            return;
        }
        if (passwordData.new_password.length < 6) {
            setPasswordError("Password minimal 6 karakter");
            return;
        }

        setChangingPassword(true);
        try {
            await authApi.changePassword(
                passwordData.current_password,
                passwordData.new_password,
                session?.accessToken as string,
            );
            showToast("Password berhasil diubah");
            setPasswordData({ current_password: "", new_password: "", confirm_password: "" });
        } catch (error) {
            setPasswordError(getErrorMessage(error, "Gagal mengubah password"));
        } finally {
            setChangingPassword(false);
        }
    };

    const getRoleBadge = (role: string) => {
        switch (role) {
            case "admin":   return <Badge variant="info">Admin</Badge>;
            case "owner":
            case "pemilik": return <Badge variant="success">Owner</Badge>;
            case "peternak": return <Badge variant="warning">Peternak</Badge>;
            default:        return <Badge>{role}</Badge>;
        }
    };

    const getActivityLabel = (action: string, resource: string) => {
        const key = `${action}__${resource}`;
        const map: Record<string, string> = {
            "login__auth": "Login ke Sistem",
            "logout__auth": "Logout dari Sistem",
            "change_password__auth": "Ganti Password",
            "create__daily_log": "Input Log Harian",
            "update__daily_log": "Update Log Harian",
            "create__death_report": "Laporan Kematian",
            "update__kandang": "Update Informasi Kandang",
            "create__user": "Tambah Pengguna",
            "update__user": "Update Pengguna",
            "delete__user": "Hapus Pengguna",
            "update__profile": "Update Profil",
            "update__phone": "Update Nomor WhatsApp",
        };
        return map[key] ?? map[action] ?? action.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
    };

    if (status === "loading") {
        return (
            <div className="flex justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600" />
            </div>
        );
    }

    const user = session?.user;

    return (
        <div className="space-y-6">
            {toast && <Toast message={toast.message} type={toast.type} onClose={hideToast} />}

            {/* Header */}
            <div>
                <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Pengaturan</h1>
                <p className="text-gray-500 mt-1">Kelola profil dan keamanan akun Anda</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-6">

                    {/* Profile Info */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                </svg>
                                Informasi Profil
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-6">
                                <div className="w-20 h-20 flex-shrink-0 rounded-full bg-gradient-to-br from-green-400 to-green-600 flex items-center justify-center text-white text-2xl font-bold shadow-lg">
                                    {user?.name?.charAt(0).toUpperCase() || "U"}
                                </div>
                                <div className="w-full flex-1 grid grid-cols-1 md:grid-cols-2 gap-4 text-center sm:text-left">
                                    <div>
                                        <p className="text-sm font-medium text-gray-500 mb-1">Nama Lengkap</p>
                                        <p className="text-gray-900 font-medium">{user?.name || "Nama User"}</p>
                                    </div>
                                    <div>
                                        <p className="text-sm font-medium text-gray-500 mb-1">Username</p>
                                        <p className="text-gray-900">@{user?.email?.split("@")[0] || "username"}</p>
                                    </div>
                                    <div>
                                        <p className="text-sm font-medium text-gray-500 mb-1">Email</p>
                                        <p className="text-gray-900">{user?.email || "email@example.com"}</p>
                                    </div>
                                    <div>
                                        <p className="text-sm font-medium text-gray-500 mb-1">Role</p>
                                        {getRoleBadge(user?.role || "user")}
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* WhatsApp Notification */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <svg className="w-5 h-5 text-green-500" viewBox="0 0 24 24" fill="currentColor">
                                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                                </svg>
                                Notifikasi WhatsApp
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <p className="text-sm text-gray-500 mb-4">
                                Masukkan nomor WhatsApp untuk menerima alert otomatis saat kondisi kandang
                                <span className="font-medium text-red-600"> Abnormal</span> atau ada
                                <span className="font-medium text-red-600"> prediksi kematian</span> dari Machine Learning.
                            </p>
                            <form onSubmit={handlePhoneSubmit} className="space-y-4 max-w-md">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Nomor WhatsApp</label>
                                    <Input
                                        type="tel"
                                        value={phoneInput}
                                        onChange={e => setPhoneInput(e.target.value)}
                                        placeholder="contoh: 08123456789"
                                    />
                                    <p className="text-xs text-gray-400 mt-1">Format: 08xxx atau 628xxx (tanpa +)</p>
                                </div>
                                <Button type="submit" disabled={savingPhone}>
                                    {savingPhone ? "Menyimpan..." : "Simpan Nomor"}
                                </Button>
                            </form>
                        </CardContent>
                    </Card>

                    {/* Kandang Info — Owner only */}
                    {isOwner && <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                                </svg>
                                Informasi Kandang
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={handleKandangSubmit} className="space-y-4 max-w-md">
                                {kandangError && (
                                    <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                                        <p className="text-red-700 text-sm">{kandangError}</p>
                                    </div>
                                )}
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Nama Kandang</label>
                                    <Input
                                        value={kandangForm.nama}
                                        onChange={e => setKandangForm({ ...kandangForm, nama: e.target.value })}
                                        placeholder="Kandang Utama"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Lokasi</label>
                                    <Input
                                        value={kandangForm.lokasi}
                                        onChange={e => setKandangForm({ ...kandangForm, lokasi: e.target.value })}
                                        placeholder="Jl. Contoh No. 1, Kota"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Tipe Kandang</label>
                                    <div className="grid grid-cols-2 gap-2">
                                        {(["Closed House", "Open House"] as const).map((t) => (
                                            <button
                                                key={t}
                                                type="button"
                                                onClick={() => setKandangForm({ ...kandangForm, tipe_kandang: t })}
                                                className={`py-2 text-sm font-semibold rounded-xl border transition-colors ${
                                                    kandangForm.tipe_kandang === t
                                                        ? "bg-emerald-50 border-emerald-300 text-emerald-700 shadow-sm"
                                                        : "bg-white border-gray-200 text-gray-500 hover:bg-gray-50"
                                                }`}
                                            >
                                                {t}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Dimensi Kandang (P × L)</label>
                                    <div className="grid grid-cols-2 gap-2">
                                        <div className="relative">
                                            <Input
                                                type="number"
                                                min={0}
                                                step="any"
                                                value={kandangForm.panjang}
                                                onChange={e => setKandangForm({ ...kandangForm, panjang: e.target.value })}
                                                placeholder="Panjang (m)"
                                            />
                                        </div>
                                        <div className="relative">
                                            <Input
                                                type="number"
                                                min={0}
                                                step="any"
                                                value={kandangForm.lebar}
                                                onChange={e => setKandangForm({ ...kandangForm, lebar: e.target.value })}
                                                placeholder="Lebar (m)"
                                            />
                                        </div>
                                    </div>
                                    {(parseFloat(kandangForm.panjang) > 0 && parseFloat(kandangForm.lebar) > 0) && (
                                        <p className="text-xs text-emerald-700 font-medium mt-1">
                                            Luas: {(parseFloat(kandangForm.panjang) * parseFloat(kandangForm.lebar)).toFixed(1)} m²
                                        </p>
                                    )}
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Kapasitas (ekor)</label>
                                    <Input
                                        type="number"
                                        value={kandangForm.kapasitas}
                                        onChange={e => setKandangForm({ ...kandangForm, kapasitas: e.target.value })}
                                        placeholder="10000"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Deskripsi</label>
                                    <Input
                                        value={kandangForm.deskripsi}
                                        onChange={e => setKandangForm({ ...kandangForm, deskripsi: e.target.value })}
                                        placeholder="Deskripsi kandang (opsional)"
                                    />
                                </div>
                                <Button type="submit" disabled={savingKandang}>
                                    {savingKandang ? "Menyimpan..." : "Simpan Informasi Kandang"}
                                </Button>
                            </form>
                        </CardContent>
                    </Card>}

                    {/* Change Password — admin only */}
                    {isAdmin && <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                </svg>
                                Ubah Password
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={handlePasswordSubmit} className="space-y-4 max-w-md">
                                {passwordError && (
                                    <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                                        <p className="text-red-700 text-sm">{passwordError}</p>
                                    </div>
                                )}
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Password Lama</label>
                                    <Input type="password" name="current_password" value={passwordData.current_password} onChange={handlePasswordChange} placeholder="Masukkan password lama" required />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Password Baru</label>
                                    <Input type="password" name="new_password" value={passwordData.new_password} onChange={handlePasswordChange} placeholder="Masukkan password baru" required />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Konfirmasi Password Baru</label>
                                    <Input type="password" name="confirm_password" value={passwordData.confirm_password} onChange={handlePasswordChange} placeholder="Konfirmasi password baru" required />
                                </div>
                                <div className="pt-2">
                                    <Button type="submit" disabled={changingPassword}>
                                        {changingPassword ? (
                                            <><div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />Mengubah...</>
                                        ) : (
                                            <><svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>Simpan Password</>
                                        )}
                                    </Button>
                                </div>
                            </form>
                        </CardContent>
                    </Card>}

                    {/* My Activity Logs */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                Aktivitas Terakhir Saya
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            {loadingLogs ? (
                                <div className="flex justify-center py-6">
                                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-green-600" />
                                </div>
                            ) : (myLogsData?.items?.length ?? 0) === 0 ? (
                                <p className="text-sm text-gray-500 text-center py-6">Belum ada aktivitas</p>
                            ) : (
                                <div className="space-y-3">
                                    {myLogsData!.items.map((log: ActivityLog) => (
                                        <div key={log.id} className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg">
                                            <div className={`mt-0.5 w-2 h-2 rounded-full flex-shrink-0 ${
                                                log.action.startsWith("create") || log.action === "login" ? "bg-green-500" :
                                                log.action.startsWith("update") || log.action === "change_password" ? "bg-blue-500" :
                                                log.action.startsWith("delete") ? "bg-red-500" : "bg-gray-400"
                                            }`} />
                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm font-medium text-gray-900">
                                                    {getActivityLabel(log.action, log.resource ?? "")}
                                                </p>
                                                <div className="flex items-center gap-2 mt-1">
                                                    {log.platform && <span className="text-xs text-gray-500 capitalize">{log.platform === "web" ? "Web" : log.platform}</span>}
                                                    <span className="text-xs text-gray-300">·</span>
                                                    <span className="text-xs text-gray-400">
                                                        {new Date(log.created_at).toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>

                {/* Sidebar */}
                <div className="space-y-6">
                    {/* Theme Switcher */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
                                </svg>
                                Tema Tampilan
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="space-y-2">
                                {themes.map((t) => (
                                    <button
                                        key={t.id}
                                        onClick={() => setTheme(t.id)}
                                        className={cn(
                                            "w-full p-3 rounded-lg border-2 transition-all text-left",
                                            theme === t.id
                                                ? "border-green-500 bg-green-50"
                                                : "border-gray-200 hover:border-gray-300 bg-white"
                                        )}
                                    >
                                        <div className="mb-2">{t.preview}</div>
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <p className="text-sm font-medium text-gray-900">{t.name}</p>
                                                <p className="text-xs text-gray-500">{t.desc}</p>
                                            </div>
                                            {theme === t.id && (
                                                <div className="w-4 h-4 rounded-full bg-green-500 flex items-center justify-center flex-shrink-0">
                                                    <svg className="w-2.5 h-2.5 text-white" fill="currentColor" viewBox="0 0 20 20">
                                                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                                    </svg>
                                                </div>
                                            )}
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                Info Akun
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                                <div className="p-2 bg-green-100 rounded-lg">
                                    <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                </div>
                                <div>
                                    <p className="text-sm font-medium text-gray-900">Status Akun</p>
                                    <p className="text-xs text-green-600">Aktif</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                                <div className="p-2 bg-blue-100 rounded-lg">
                                    <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                </div>
                                <div>
                                    <p className="text-sm font-medium text-gray-900">Sesi Login</p>
                                    <p className="text-xs text-gray-500">Aktif sekarang</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                Bantuan
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            <p className="text-sm text-gray-500">Butuh bantuan? Hubungi administrator sistem.</p>
                            <a href="mailto:support@broilabs.com" className="inline-flex items-center gap-2 text-sm text-green-600 hover:text-green-700">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                </svg>
                                support@broilabs.com
                            </a>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    );
}
