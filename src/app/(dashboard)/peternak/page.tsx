"use client";

import { useState, useEffect, useMemo } from "react";
import {
    Plus,
    Search,
    Edit2,
    Power,
    CheckCircle,
    UserX,
    Users,
    RefreshCw,
    AlertCircle,
    Phone,
    Mail,
    ChevronLeft,
    ChevronRight,
} from "lucide-react";
import { RequireOwner } from "@/components/auth/require-owner";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { Toast, useToast } from "@/components/ui/toast";
import { PeternakModal } from "@/components/modals/PeternakModal";
import {
    usePeternaks,
    useDeactivatePeternak,
    useReactivatePeternak,
} from "@/hooks/useApi";
import type { Peternak } from "@/types";

function PeternakManagementContent() {
    const { toast, show: showToast, hide: hideToast } = useToast();

    // Filters and pagination state
    const [page, setPage] = useState(1);
    const [perPage] = useState(10);
    const [searchQuery, setSearchQuery] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");

    // Modals state
    const [isFormModalOpen, setIsFormModalOpen] = useState(false);
    const [editingPeternak, setEditingPeternak] = useState<Peternak | null>(null);

    // Action dialog state (deactivate / reactivate)
    const [actionTarget, setActionTarget] = useState<{
        peternak: Peternak;
        type: "deactivate" | "reactivate";
    } | null>(null);

    const { mutate: deactivatePeternak, loading: isDeactivating } = useDeactivatePeternak();
    const { mutate: reactivatePeternak, loading: isReactivating } = useReactivatePeternak();

    // Debounce search input (350ms) & reset page to 1
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchQuery.trim());
            setPage(1);
        }, 350);
        return () => clearTimeout(timer);
    }, [searchQuery]);

    // Reset page to 1 when statusFilter changes
    const handleStatusFilterChange = (newStatus: "all" | "active" | "inactive") => {
        setStatusFilter(newStatus);
        setPage(1);
    };

    const isActiveParam = useMemo(() => {
        if (statusFilter === "active") return true;
        if (statusFilter === "inactive") return false;
        return undefined;
    }, [statusFilter]);

    // Data fetching hook
    const { peternaks, meta, loading, error, refetch } = usePeternaks({
        page,
        per_page: perPage,
        search: debouncedSearch || undefined,
        is_active: isActiveParam,
    });

    // Handle Deactivate / Reactivate
    const handleConfirmAction = async () => {
        if (!actionTarget) return;
        const { peternak, type } = actionTarget;

        if (type === "deactivate") {
            const res = await deactivatePeternak(peternak.id);
            if (res.success) {
                showToast(`Akun peternak ${peternak.full_name} berhasil dinonaktifkan`, "success");
                await refetch();
            } else {
                showToast(res.error || "Gagal menonaktifkan akun peternak", "error");
            }
        } else {
            const res = await reactivatePeternak(peternak.id);
            if (res.success) {
                showToast(`Akun peternak ${peternak.full_name} berhasil diaktifkan kembali`, "success");
                await refetch();
            } else {
                showToast(res.error || "Gagal mengaktifkan kembali akun peternak", "error");
            }
        }

        setActionTarget(null);
    };

    const isActionLoading = isDeactivating || isReactivating;

    const totalPages = meta?.total_pages || 1;
    const totalItems = meta?.total || 0;

    return (
        <div className="space-y-6">
            {toast && (
                <Toast
                    message={toast.message}
                    type={toast.type}
                    onClose={hideToast}
                />
            )}

            {/* Modal Tambah / Edit */}
            <PeternakModal
                isOpen={isFormModalOpen}
                onClose={() => {
                    setIsFormModalOpen(false);
                    setEditingPeternak(null);
                }}
                onSuccess={(msg) => {
                    showToast(msg, "success");
                    refetch();
                }}
                peternak={editingPeternak}
            />

            {/* Modal Dialog Konfirmasi Nonaktif / Aktifkan */}
            <Modal
                isOpen={!!actionTarget}
                onClose={() => !isActionLoading && setActionTarget(null)}
                title={
                    actionTarget?.type === "deactivate"
                        ? "Konfirmasi Nonaktifkan Peternak"
                        : "Konfirmasi Aktifkan Peternak"
                }
            >
                {actionTarget && (
                    <div className="space-y-4">
                        <div className="flex items-start gap-3">
                            <div
                                className={`p-3 rounded-full flex-shrink-0 ${
                                    actionTarget.type === "deactivate"
                                        ? "bg-red-100 text-red-600"
                                        : "bg-green-100 text-green-600"
                                }`}
                            >
                                {actionTarget.type === "deactivate" ? (
                                    <UserX className="w-6 h-6" />
                                ) : (
                                    <CheckCircle className="w-6 h-6" />
                                )}
                            </div>
                            <div>
                                <h4 className="text-base font-semibold text-gray-900">
                                    {actionTarget.type === "deactivate"
                                        ? "Nonaktifkan Akun Peternak"
                                        : "Aktifkan Kembali Akun"}
                                </h4>
                                <p className="text-sm text-gray-600 mt-1">
                                    {actionTarget.type === "deactivate" ? (
                                        <>
                                            Apakah Anda yakin ingin menonaktifkan akun{" "}
                                            <span className="font-semibold text-gray-900">
                                                {actionTarget.peternak.full_name}
                                            </span>{" "}
                                            (@{actionTarget.peternak.username})? Peternak tidak akan dapat login
                                            dan seluruh sesi aktifnya akan segera dicabut.
                                        </>
                                    ) : (
                                        <>
                                            Apakah Anda yakin ingin mengaktifkan kembali akun{" "}
                                            <span className="font-semibold text-gray-900">
                                                {actionTarget.peternak.full_name}
                                            </span>{" "}
                                            (@{actionTarget.peternak.username})? Peternak akan dapat login
                                            kembali ke sistem.
                                        </>
                                    )}
                                </p>
                            </div>
                        </div>

                        <div className="flex justify-end gap-3 pt-3 border-t border-gray-100">
                            <Button
                                variant="secondary"
                                onClick={() => setActionTarget(null)}
                                disabled={isActionLoading}
                            >
                                Batal
                            </Button>
                            <Button
                                variant={actionTarget.type === "deactivate" ? "danger" : "primary"}
                                onClick={handleConfirmAction}
                                isLoading={isActionLoading}
                            >
                                {actionTarget.type === "deactivate"
                                    ? "Ya, Nonaktifkan"
                                    : "Ya, Aktifkan"}
                            </Button>
                        </div>
                    </div>
                )}
            </Modal>

            {/* Page Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-xl sm:text-2xl font-bold text-gray-900">
                        Manajemen Peternak
                    </h1>
                    <p className="text-gray-500 mt-1 text-sm">
                        Kelola akun peternak yang bertugas di kandang-kandang Anda
                    </p>
                </div>
                <Button
                    onClick={() => {
                        setEditingPeternak(null);
                        setIsFormModalOpen(true);
                    }}
                    className="flex items-center gap-2"
                >
                    <Plus className="w-4 h-4" />
                    Tambah Peternak
                </Button>
            </div>

            {/* Filter Toolbar */}
            <Card>
                <CardContent className="p-4">
                    <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
                        {/* Search Input */}
                        <div className="relative flex-1">
                            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                            <input
                                type="text"
                                placeholder="Cari nama lengkap, username, atau email..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full pl-10 pr-4 py-2 text-sm bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:bg-white transition-all text-gray-900 placeholder-gray-400"
                            />
                            {searchQuery && (
                                <button
                                    onClick={() => setSearchQuery("")}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs"
                                >
                                    Hapus
                                </button>
                            )}
                        </div>

                        {/* Status Filter Buttons */}
                        <div className="flex items-center gap-1.5 bg-gray-100 p-1 rounded-lg self-start md:self-auto">
                            <button
                                onClick={() => handleStatusFilterChange("all")}
                                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
                                    statusFilter === "all"
                                        ? "bg-white text-gray-900 shadow-sm"
                                        : "text-gray-600 hover:text-gray-900"
                                }`}
                            >
                                Semua
                            </button>
                            <button
                                onClick={() => handleStatusFilterChange("active")}
                                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
                                    statusFilter === "active"
                                        ? "bg-white text-green-700 shadow-sm"
                                        : "text-gray-600 hover:text-gray-900"
                                }`}
                            >
                                Aktif
                            </button>
                            <button
                                onClick={() => handleStatusFilterChange("inactive")}
                                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
                                    statusFilter === "inactive"
                                        ? "bg-white text-red-700 shadow-sm"
                                        : "text-gray-600 hover:text-gray-900"
                                }`}
                            >
                                Nonaktif
                            </button>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Error State */}
            {error && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between gap-3 text-red-700 text-sm">
                    <div className="flex items-center gap-2">
                        <AlertCircle className="w-5 h-5 flex-shrink-0" />
                        <span>Gagal memuat data peternak: {error}</span>
                    </div>
                    <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => refetch()}
                        className="flex items-center gap-1 text-xs"
                    >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Coba Lagi
                    </Button>
                </div>
            )}

            {/* Main Content Area */}
            {loading ? (
                <Card>
                    <CardContent className="py-16 text-center">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600 mx-auto mb-3" />
                        <p className="text-sm text-gray-500">Memuat data peternak...</p>
                    </CardContent>
                </Card>
            ) : peternaks.length === 0 ? (
                /* Empty State */
                <Card>
                    <CardContent className="py-16 text-center">
                        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
                            <Users className="w-8 h-8" />
                        </div>
                        <h3 className="text-lg font-semibold text-gray-900 mb-1">
                            {debouncedSearch || statusFilter !== "all"
                                ? "Peternak Tidak Ditemukan"
                                : "Belum Ada Peternak"}
                        </h3>
                        <p className="text-sm text-gray-500 max-w-sm mx-auto mb-5">
                            {debouncedSearch || statusFilter !== "all"
                                ? "Tidak ada peternak yang cocok dengan kriteria pencarian atau filter yang dipilih."
                                : "Anda belum mendaftarkan peternak. Tambahkan akun peternak untuk membantu operasional kandang Anda."}
                        </p>
                        {debouncedSearch || statusFilter !== "all" ? (
                            <Button
                                variant="secondary"
                                onClick={() => {
                                    setSearchQuery("");
                                    setStatusFilter("all");
                                }}
                            >
                                Reset Filter
                            </Button>
                        ) : (
                            <Button
                                onClick={() => {
                                    setEditingPeternak(null);
                                    setIsFormModalOpen(true);
                                }}
                            >
                                <Plus className="w-4 h-4 mr-2" />
                                Tambah Peternak Sekarang
                            </Button>
                        )}
                    </CardContent>
                </Card>
            ) : (
                /* Table Card */
                <Card className="overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="border-b border-gray-100 bg-gray-50/75 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                                    <th className="py-3.5 px-4 sm:px-6">Peternak</th>
                                    <th className="py-3.5 px-4">Kontak</th>
                                    <th className="py-3.5 px-4">Status</th>
                                    <th className="py-3.5 px-4">Terdaftar Sejak</th>
                                    <th className="py-3.5 px-4 sm:px-6 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 text-sm">
                                {peternaks.map((p) => {
                                    const formattedDate = new Date(p.created_at).toLocaleDateString(
                                        "id-ID",
                                        {
                                            day: "numeric",
                                            month: "short",
                                            year: "numeric",
                                        }
                                    );

                                    return (
                                        <tr
                                            key={p.id}
                                            className="hover:bg-gray-50/60 transition-colors"
                                        >
                                            {/* Nama & Username */}
                                            <td className="py-3.5 px-4 sm:px-6">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-800 font-semibold flex items-center justify-center text-sm flex-shrink-0">
                                                        {p.full_name.charAt(0).toUpperCase()}
                                                    </div>
                                                    <div>
                                                        <div className="font-medium text-gray-900">
                                                            {p.full_name}
                                                        </div>
                                                        <div className="text-xs text-gray-500">
                                                            @{p.username}
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Kontak */}
                                            <td className="py-3.5 px-4">
                                                <div className="space-y-1">
                                                    <div className="flex items-center gap-1.5 text-xs text-gray-600">
                                                        <Mail className="w-3.5 h-3.5 text-gray-400" />
                                                        <span>{p.email}</span>
                                                    </div>
                                                    {p.phone && (
                                                        <div className="flex items-center gap-1.5 text-xs text-gray-500">
                                                            <Phone className="w-3.5 h-3.5 text-gray-400" />
                                                            <span>{p.phone}</span>
                                                        </div>
                                                    )}
                                                </div>
                                            </td>

                                            {/* Status */}
                                            <td className="py-3.5 px-4">
                                                {p.is_active ? (
                                                    <Badge variant="success">Aktif</Badge>
                                                ) : (
                                                    <Badge
                                                        variant="default"
                                                        className="bg-gray-100 text-gray-500 border-gray-200"
                                                    >
                                                        Nonaktif
                                                    </Badge>
                                                )}
                                            </td>

                                            {/* Tanggal */}
                                            <td className="py-3.5 px-4 text-xs text-gray-500">
                                                {formattedDate}
                                            </td>

                                            {/* Aksi */}
                                            <td className="py-3.5 px-4 sm:px-6 text-right">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    {/* Edit Button */}
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => {
                                                            setEditingPeternak(p);
                                                            setIsFormModalOpen(true);
                                                        }}
                                                        className="h-8 w-8 p-0 text-gray-500 hover:text-gray-900 hover:bg-gray-100"
                                                        title="Edit Data Peternak"
                                                    >
                                                        <Edit2 className="w-4 h-4" />
                                                    </Button>

                                                    {/* Toggle Deactivate / Reactivate */}
                                                    {p.is_active ? (
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            onClick={() =>
                                                                setActionTarget({
                                                                    peternak: p,
                                                                    type: "deactivate",
                                                                })
                                                            }
                                                            className="h-8 w-8 p-0 text-red-500 hover:text-red-700 hover:bg-red-50"
                                                            title="Nonaktifkan Akun"
                                                        >
                                                            <Power className="w-4 h-4" />
                                                        </Button>
                                                    ) : (
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            onClick={() =>
                                                                setActionTarget({
                                                                    peternak: p,
                                                                    type: "reactivate",
                                                                })
                                                            }
                                                            className="h-8 w-8 p-0 text-green-600 hover:text-green-800 hover:bg-green-50"
                                                            title="Aktifkan Kembali Akun"
                                                        >
                                                            <CheckCircle className="w-4 h-4" />
                                                        </Button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination Card Footer */}
                    <div className="py-3.5 px-4 sm:px-6 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-500">
                        <div>
                            Menampilkan{" "}
                            <span className="font-medium text-gray-900">
                                {Math.min((page - 1) * perPage + 1, totalItems)}
                            </span>{" "}
                            -{" "}
                            <span className="font-medium text-gray-900">
                                {Math.min(page * perPage, totalItems)}
                            </span>{" "}
                            dari{" "}
                            <span className="font-medium text-gray-900">
                                {totalItems}
                            </span>{" "}
                            peternak
                        </div>

                        <div className="flex items-center gap-2">
                            <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
                                disabled={page <= 1 || loading}
                                className="h-8 px-2.5 flex items-center gap-1 text-xs"
                            >
                                <ChevronLeft className="w-3.5 h-3.5" />
                                Sebelumnya
                            </Button>
                            <span className="px-2 font-medium text-gray-700">
                                {page} / {totalPages}
                            </span>
                            <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => setPage((prev) => Math.min(prev + 1, totalPages))}
                                disabled={page >= totalPages || loading}
                                className="h-8 px-2.5 flex items-center gap-1 text-xs"
                            >
                                Selanjutnya
                                <ChevronRight className="w-3.5 h-3.5" />
                            </Button>
                        </div>
                    </div>
                </Card>
            )}
        </div>
    );
}

export default function PeternakPage() {
    return (
        <RequireOwner>
            <PeternakManagementContent />
        </RequireOwner>
    );
}
