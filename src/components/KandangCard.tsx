"use client";

import { Pencil, Trash2, LayoutGrid, Ruler, Maximize2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Kandang } from "@/store/useKandangStore";

interface KandangCardProps {
    kandang: Kandang;
    onEdit: (kandang: Kandang) => void;
    onDelete: (kandang: Kandang) => void;
    canManage?: boolean;
    canEdit?: boolean;
    canDelete?: boolean;
}

export function KandangCard({
    kandang,
    onEdit,
    onDelete,
    canManage,
    canEdit = canManage ?? false,
    canDelete = canManage ?? false,
}: KandangCardProps) {
    const tipe = kandang.tipe_kandang || kandang.type || "Closed House";
    const isClosed = tipe === "Closed House";

    return (
        <div className="bg-white border border-slate-100 rounded-2xl p-4 sm:p-6 shadow-sm hover:shadow-md transition-all duration-200">
            {/* Badges */}
            <div className="flex items-center justify-between mb-4">
                <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                    isClosed
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-amber-50 text-amber-700 border-amber-200"
                }`}>
                    {tipe}
                </span>
                <Badge variant={kandang.isActive ? "success" : "danger"}>
                    {kandang.isActive ? "Aktif" : "Nonaktif"}
                </Badge>
            </div>

            {/* Name & ID */}
            <div className="mb-4">
                <h3 className="text-lg font-bold text-slate-800 leading-tight">{kandang.name}</h3>
                <p className="text-xs text-slate-400 mt-0.5">ID: {kandang.code}</p>
                {kandang.pemilikName && (
                    <p className="text-xs text-slate-400 mt-0.5">Pemilik: {kandang.pemilikName}</p>
                )}
            </div>

            {/* Details: Dimensi, Luas, Kapasitas */}
            <div className="space-y-2 py-3 border-t border-slate-100 text-sm">
                <div className="flex items-center justify-between text-slate-600">
                    <span className="flex items-center gap-1.5 text-slate-400 text-xs sm:text-sm">
                        <Ruler className="w-4 h-4 text-slate-400" />
                        Dimensi (P × L)
                    </span>
                    <span className="font-medium text-slate-700 text-xs sm:text-sm">
                        {kandang.panjang && kandang.lebar
                            ? `${kandang.panjang}m × ${kandang.lebar}m`
                            : "-"}
                    </span>
                </div>

                <div className="flex items-center justify-between text-slate-600">
                    <span className="flex items-center gap-1.5 text-slate-400 text-xs sm:text-sm">
                        <Maximize2 className="w-4 h-4 text-emerald-500" />
                        Luas Kandang
                    </span>
                    <span className="font-semibold text-emerald-700 text-xs sm:text-sm">
                        {kandang.luas ? `${kandang.luas.toLocaleString("id-ID")} m²` : "-"}
                    </span>
                </div>

                <div className="flex items-center justify-between text-slate-600">
                    <span className="flex items-center gap-1.5 text-slate-400 text-xs sm:text-sm">
                        <LayoutGrid className="w-4 h-4 text-slate-400" />
                        Kapasitas
                    </span>
                    <span className="font-medium text-slate-700 text-xs sm:text-sm">
                        {kandang.capacity ? `${kandang.capacity.toLocaleString("id-ID")} Ekor` : "0 Ekor"}
                    </span>
                </div>
            </div>

            {(canEdit || canDelete) && (
                <div className="flex justify-end gap-3 mt-2 border-t border-slate-100 pt-4">
                    {canEdit && (
                        <button
                            onClick={() => onEdit(kandang)}
                            className="border border-slate-200 bg-white text-slate-600 px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-slate-50 transition-colors"
                        >
                            <Pencil className="w-4 h-4" />
                            Edit
                        </button>
                    )}
                    {canDelete && (
                        <button
                            onClick={() => onDelete(kandang)}
                            className="bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-red-700 transition-colors"
                        >
                            <Trash2 className="w-4 h-4" />
                            Hapus
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}