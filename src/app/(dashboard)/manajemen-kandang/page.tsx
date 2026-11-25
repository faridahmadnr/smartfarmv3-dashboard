"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Birdhouse, Plus, ShieldAlert } from "lucide-react";
import { useKandangStore } from "@/store/useKandangStore";
import { KandangCard } from "@/components/KandangCard";
import { KandangFormModal } from "@/components/modals/KandangFormModal";
import { DeleteKandangModal } from "@/components/modals/DeleteKandangModal";
import { Toast, useToast } from "@/components/ui/toast";
import { useRole } from "@/hooks/useRole";

function ManajemenKandangContent() {
    const { isAdmin, isOwner } = useRole();
    const canEdit = isAdmin || isOwner;
    const {
        kandangList,
        isLoading,
        error,
        fetchKandangList,
        openFormModal,
        openDeleteModal,
    } = useKandangStore();
    const { toast, show: showToast, hide: hideToast } = useToast();

    useEffect(() => {
        fetchKandangList();
    }, [fetchKandangList]);

    return (
        <div className="space-y-6">
            {/* ── Header ──────────────────────────────────────────────────── */}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Manajemen Kandang</h1>
                    <p className="text-sm text-gray-400 mt-1">
                        Kelola data kandang, kapasitas, dan status operasional
                    </p>
                </div>
                {canEdit && (
                    <button
                        onClick={() => openFormModal(null)}
                        className="flex items-center gap-1.5 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-xl transition-colors"
                    >
                        <Plus className="w-4 h-4" />
                        Tambah Kandang
                    </button>
                )}
            </div>

            {/* ── Loading state ───────────────────────────────────────────── */}
            {isLoading && (
                <div className="flex justify-center py-16">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600" />
                </div>
            )}

            {/* ── Error state ─────────────────────────────────────────────── */}
            {!isLoading && error && (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex items-center justify-between gap-4">
                    <p className="text-sm text-red-700">Gagal mengambil data kandang: {error}</p>
                    <button
                        onClick={() => fetchKandangList()}
                        className="px-3 py-1.5 text-sm font-semibold text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-100 transition-colors"
                    >
                        Coba Lagi
                    </button>
                </div>
            )}

            {/* ── Empty state ─────────────────────────────────────────────── */}
            {!isLoading && !error && kandangList.length === 0 && (
                <div className="bg-white border border-gray-100 rounded-2xl py-16 text-center shadow-sm">
                    <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-gray-50 flex items-center justify-center">
                        <Birdhouse className="w-7 h-7 text-gray-300" />
                    </div>
                    <h3 className="text-base font-semibold text-gray-800 mb-1">Belum ada kandang</h3>
                    <p className="text-sm text-gray-400 mb-4">
                        Mulai dengan menambahkan kandang baru
                    </p>
                    {canEdit && (
                        <button
                            onClick={() => openFormModal(null)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-xl transition-colors"
                        >
                            <Plus className="w-4 h-4" />
                            Tambah Kandang
                        </button>
                    )}
                </div>
            )}

            {/* ── Grid ─────────────────────────────────────────────────────── */}
            {!isLoading && !error && kandangList.length > 0 && (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                    {kandangList.map((kandang) => (
                        <KandangCard
                            key={kandang.id}
                            kandang={kandang}
                            canEdit={canEdit}
                            canDelete={isAdmin}
                            onEdit={(k) => openFormModal(k)}
                            onDelete={(k) => openDeleteModal(k)}
                        />
                    ))}
                </div>
            )}

            {/* ── Modals ──────────────────────────────────────────────────── */}
            {canEdit && <KandangFormModal onNotify={showToast} />}
            {isAdmin && <DeleteKandangModal onNotify={showToast} />}

            {toast && <Toast message={toast.message} type={toast.type} onClose={hideToast} />}
        </div>
    );
}

function RequireAdminOrOwner({ children }: { children: React.ReactNode }) {
    const router = useRouter();
    const { status, isAdmin, isOwner } = useRole();
    const isAllowed = isAdmin || isOwner;

    useEffect(() => {
        if (status === "authenticated" && !isAllowed) {
            router.replace("/?denied=admin_or_owner");
        }
    }, [status, isAllowed, router]);

    if (status === "loading") {
        return (
            <div className="flex justify-center py-16">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600" />
            </div>
        );
    }

    if (!isAllowed) {
        return (
            <div className="flex justify-center py-16">
                <div className="max-w-md w-full bg-white border border-gray-100 rounded-2xl shadow-sm p-8 text-center">
                    <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-red-50 flex items-center justify-center">
                        <ShieldAlert className="w-7 h-7 text-red-500" />
                    </div>
                    <h2 className="text-lg font-bold text-gray-900">Akses Ditolak</h2>
                    <p className="text-sm text-gray-500 mt-1.5">
                        Halaman ini khusus untuk Admin dan Pemilik (Owner). Anda akan diarahkan kembali ke dashboard.
                    </p>
                    <Link
                        href="/"
                        className="inline-block mt-5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-xl transition-colors"
                    >
                        Ke Dashboard
                    </Link>
                </div>
            </div>
        );
    }

    return <>{children}</>;
}

export default function ManajemenKandangPage() {
    return (
        <RequireAdminOrOwner>
            <ManajemenKandangContent />
        </RequireAdminOrOwner>
    );
}
