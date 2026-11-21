"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { Birdhouse, Loader2, X } from "lucide-react";
import { useKandangStore, Kandang, KandangType } from "@/store/useKandangStore";
import { ToastType } from "@/components/ui/toast";
import { usersApi } from "@/lib/api";
import { useRole } from "@/hooks/useRole";

type Notify = (message: string, type?: ToastType) => void;

interface OwnerOption {
    id: string;
    full_name: string;
    username?: string;
}

function extractOwners(response: unknown): OwnerOption[] {
    const res = response as { data?: unknown; items?: unknown } | null;
    const data = res?.data;
    if (Array.isArray(data)) return data as OwnerOption[];
    const nested = (data as { items?: unknown } | undefined)?.items;
    if (Array.isArray(nested)) return nested as OwnerOption[];
    if (Array.isArray(res?.items)) return res.items as OwnerOption[];
    return [];
}

interface FormProps {
    editingKandang: Kandang | null;
    onClose: () => void;
    onNotify: Notify;
}

function KandangForm({ editingKandang, onClose, onNotify }: FormProps) {
    const { createKandang, updateKandang, isSubmitting } = useKandangStore();
    const { isAdmin } = useRole();
    const { data: session } = useSession();
    const isEdit = !!editingKandang;

    const [name, setName] = useState(editingKandang?.name ?? "");
    const [type, setType] = useState<KandangType>(
        editingKandang?.type === "Open House" ? "Open House" : "Closed House"
    );
    const [panjang, setPanjang] = useState(
        editingKandang?.panjang != null ? String(editingKandang.panjang) : ""
    );
    const [lebar, setLebar] = useState(
        editingKandang?.lebar != null ? String(editingKandang.lebar) : ""
    );
    const [capacity, setCapacity] = useState(
        editingKandang ? String(editingKandang.capacity) : ""
    );
    const [isActive, setIsActive] = useState(editingKandang?.isActive ?? true);
    const [owners, setOwners] = useState<OwnerOption[]>([]);
    const [ownersLoading, setOwnersLoading] = useState(false);
    const [pemilikId, setPemilikId] = useState("");

    const pNum = parseFloat(panjang) || 0;
    const lNum = parseFloat(lebar) || 0;
    const computedLuas = pNum > 0 && lNum > 0 ? Math.round(pNum * lNum * 100) / 100 : (editingKandang?.luas ?? 0);

    // Admin wajib memilih Owner pemilik kandang; tanpa ini backend assign ke akun admin.
    useEffect(() => {
        if (!isAdmin || isEdit || !session?.accessToken) return;
        let active = true;
        const timer = setTimeout(() => {
            if (!active) return;
            setOwnersLoading(true);
            usersApi.list({ role: "pemilik", per_page: 100 }, session.accessToken)
                .then((res) => {
                    if (!active) return;
                    const list = extractOwners(res);
                    setOwners(list);
                    setPemilikId((prev) => prev || list[0]?.id || "");
                })
                .catch(() => { if (active) setOwners([]); })
                .finally(() => { if (active) setOwnersLoading(false); });
        }, 0);
        return () => { active = false; clearTimeout(timer); };
    }, [isAdmin, isEdit, session?.accessToken]);

    const requireOwner = isAdmin && !isEdit;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!name.trim() || isSubmitting) return;

        if (requireOwner && !pemilikId) {
            onNotify("Pilih Owner pemilik kandang terlebih dahulu", "error");
            return;
        }

        const p = parseFloat(panjang) || 0;
        const l = parseFloat(lebar) || 0;
        const luas = p > 0 && l > 0 ? Math.round(p * l * 100) / 100 : (editingKandang?.luas ?? 0);

        const payload = {
            name: name.trim(),
            type,
            panjang: p > 0 ? p : undefined,
            lebar: l > 0 ? l : undefined,
            luas: luas > 0 ? luas : undefined,
            tipe_kandang: type,
            capacity: parseInt(capacity) || 0,
            isActive,
            pemilikId: requireOwner ? pemilikId : undefined,
        };

        const success =
            isEdit && editingKandang
                ? await updateKandang(editingKandang.id, payload)
                : await createKandang(payload);

        if (success) {
            onNotify(isEdit ? "Kandang berhasil diperbarui" : "Kandang berhasil ditambahkan", "success");
            onClose();
        } else {
            onNotify(
                useKandangStore.getState().error ?? "Terjadi kesalahan, coba lagi",
                "error"
            );
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            {/* Nama */}
            <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">
                    Nama Kandang
                </label>
                <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Kandang A"
                    required
                    disabled={isSubmitting}
                    className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 text-gray-700 placeholder:text-gray-300 disabled:bg-gray-50 disabled:text-gray-400"
                />
            </div>

            {/* Tipe Kandang */}
            <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">
                    Tipe Kandang
                </label>
                <div className="grid grid-cols-2 gap-2">
                    {(["Closed House", "Open House"] as const).map((t) => (
                        <button
                            key={t}
                            type="button"
                            disabled={isSubmitting}
                            onClick={() => setType(t)}
                            className={`py-2.5 text-sm font-semibold rounded-xl border transition-colors disabled:opacity-60 ${
                                type === t
                                    ? "bg-emerald-50 border-emerald-300 text-emerald-700 shadow-sm"
                                    : "bg-white border-gray-200 text-gray-500 hover:bg-gray-50"
                            }`}
                        >
                            {t}
                        </button>
                    ))}
                </div>
            </div>

            {/* Dimensi Kandang (P x L) */}
            <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">
                    Dimensi Kandang (P × L)
                </label>
                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <div className="relative">
                            <input
                                type="number"
                                min={0}
                                step="any"
                                value={panjang}
                                onChange={(e) => setPanjang(e.target.value)}
                                placeholder="Panjang"
                                disabled={isSubmitting}
                                className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 pr-8 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 text-gray-700 placeholder:text-gray-300 disabled:bg-gray-50"
                            />
                            <span className="absolute right-3 top-2.5 text-xs font-medium text-gray-400">m</span>
                        </div>
                    </div>
                    <div>
                        <div className="relative">
                            <input
                                type="number"
                                min={0}
                                step="any"
                                value={lebar}
                                onChange={(e) => setLebar(e.target.value)}
                                placeholder="Lebar"
                                disabled={isSubmitting}
                                className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 pr-8 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 text-gray-700 placeholder:text-gray-300 disabled:bg-gray-50"
                            />
                            <span className="absolute right-3 top-2.5 text-xs font-medium text-gray-400">m</span>
                        </div>
                    </div>
                </div>
                {/* Auto Calculated Luas Display */}
                <div className="mt-2 px-3 py-2 bg-emerald-50/70 border border-emerald-100 rounded-xl flex items-center justify-between text-xs text-emerald-800">
                    <span className="font-medium text-emerald-700">Luas Otomatis (P × L):</span>
                    <span className="font-bold text-sm text-emerald-900">
                        {pNum > 0 && lNum > 0
                            ? `${computedLuas.toLocaleString("id-ID")} m²`
                            : editingKandang?.luas
                            ? `${editingKandang.luas.toLocaleString("id-ID")} m²`
                            : "-"}
                    </span>
                </div>
            </div>

            {/* Kapasitas */}
            <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">
                    Kapasitas (ekor)
                </label>
                <input
                    type="number"
                    min={0}
                    value={capacity}
                    onChange={(e) => setCapacity(e.target.value)}
                    placeholder="Contoh: 10000"
                    required
                    disabled={isSubmitting}
                    className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 text-gray-700 placeholder:text-gray-300 disabled:bg-gray-50 disabled:text-gray-400"
                />
            </div>

            {/* Status */}
            <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">
                    Status Operasional
                </label>
                <select
                    value={isActive ? "Aktif" : "Nonaktif"}
                    onChange={(e) => setIsActive(e.target.value === "Aktif")}
                    disabled={isSubmitting}
                    className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 text-gray-700 disabled:bg-gray-50"
                >
                    <option value="Aktif">Aktif</option>
                    <option value="Nonaktif">Nonaktif</option>
                </select>
            </div>

            {/* Owner (khusus admin, saat tambah kandang) */}
            {requireOwner && (
                <div>
                    <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">
                        Owner Pemilik Kandang
                    </label>
                    {ownersLoading ? (
                        <div className="flex items-center gap-2 text-xs text-gray-400 py-2.5">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" /> Memuat daftar Owner...
                        </div>
                    ) : owners.length === 0 ? (
                        <p className="text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-xl px-3 py-2">
                            Belum ada akun Owner. Buat akun Owner dulu di menu Manajemen User.
                        </p>
                    ) : (
                        <select
                            value={pemilikId}
                            onChange={(e) => setPemilikId(e.target.value)}
                            disabled={isSubmitting}
                            className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 text-gray-700 disabled:bg-gray-50"
                        >
                            {owners.map((owner) => (
                                <option key={owner.id} value={owner.id}>
                                    {owner.full_name}{owner.username ? ` (@${owner.username})` : ""}
                                </option>
                            ))}
                        </select>
                    )}
                </div>
            )}

            {/* Actions */}
            <div className="flex gap-2 pt-1">
                <button
                    type="button"
                    onClick={onClose}
                    disabled={isSubmitting}
                    className="flex-1 py-2.5 text-sm font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors disabled:opacity-60"
                >
                    Batal
                </button>
                <button
                    type="submit"
                    disabled={isSubmitting || (requireOwner && owners.length === 0)}
                    className="flex-1 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                    {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    {isEdit ? "Simpan Perubahan" : "Tambahkan"}
                </button>
            </div>
        </form>
    );
}

interface KandangFormModalProps {
    onNotify?: Notify;
}

export function KandangFormModal({ onNotify = () => {} }: KandangFormModalProps) {
    const { isFormModalOpen, editingKandang, closeFormModal } = useKandangStore();

    if (!isFormModalOpen) return null;

    const isEdit = !!editingKandang;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={closeFormModal} />
            <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto">
                <div className="h-1.5 w-full bg-emerald-500 rounded-t-2xl" />
                <div className="p-6">
                    {/* Header */}
                    <div className="flex items-center justify-between mb-5">
                        <div className="flex items-center gap-2.5">
                            <div className="p-2 bg-emerald-50 rounded-xl">
                                <Birdhouse className="w-5 h-5 text-emerald-600" />
                            </div>
                            <h2 className="text-base font-bold text-gray-900">
                                {isEdit ? "Edit Kandang" : "Tambah Kandang"}
                            </h2>
                        </div>
                        <button
                            onClick={closeFormModal}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>

                    <KandangForm
                        key={editingKandang?.id ?? "new"}
                        editingKandang={editingKandang}
                        onClose={closeFormModal}
                        onNotify={onNotify}
                    />
                </div>
            </div>
        </div>
    );
}