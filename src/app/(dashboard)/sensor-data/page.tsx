"use client";

import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { useSession } from "next-auth/react";
import {
    Thermometer, Droplets, Wind, Users, HeartCrack,
    TrendingUp, Table2, Database, Download,
    ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight,
    ArrowUpDown, ArrowUp, ArrowDown,
    X, RotateCcw, SlidersHorizontal, ChevronDown,
} from "lucide-react";
import {
    XAxis, YAxis, CartesianGrid, Tooltip,
    ResponsiveContainer, AreaChart, Area,
} from "recharts";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { sensorDataApi } from "@/lib/api";
import { useSensorData, useCreateSensorData, useTodayDeathTotal, useTodayDailyLog, type SensorData } from "@/hooks/useApi";
import { useLiveSensorData, type LiveSensorReading } from "@/hooks/useLiveSensorData";
import { useKandangStore } from "@/store/useKandangStore";
import { useRole } from "@/hooks/useRole";

// ─── Stat Card (same pattern as dashboard) ────────────────────────────────────

function StatCard({
    label, value, unit, sub, icon, iconBg, iconColor, topBar,
}: {
    label: string; value: string; unit?: string; sub?: string;
    icon: React.ReactNode; iconBg: string; iconColor: string; topBar: string;
}) {
    return (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className={`h-1 w-full ${topBar}`} />
            <div className="p-4">
                <div className="flex items-center justify-between mb-2">
                    <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">{label}</p>
                    <div className={`p-1.5 rounded-xl ${iconBg} ${iconColor}`}>{icon}</div>
                </div>
                <div className="flex items-baseline gap-1.5">
                    <span className="text-xl font-bold text-gray-900 tracking-tight">{value}</span>
                    {unit && <span className="text-xs text-gray-400 font-medium">{unit}</span>}
                </div>
                {sub && <p className="text-xs text-gray-400 mt-1">{sub}</p>}
            </div>
        </div>
    );
}

// ─── Sort helpers ─────────────────────────────────────────────────────────────

type SortKey = "timestamp" | "hari_ke" | "suhu" | "kelembaban" | "amoniak" | "populasi";
type SortDir = "asc" | "desc";
type SensorRow = SensorData | LiveSensorReading;

interface ChartPoint {
    time: string;
    date: string;
    fullTime: string;
    suhu: number;
    kelembaban: number;
    amoniak: number;
    populasi?: number | null;
    death?: number | null;
    pakan?: number | null;
    minum?: number | null;
}

const SENSOR_FIELDS: { label: string; name: "suhu" | "kelembaban" | "amoniak"; step: string; placeholder: string }[] = [
    { label: "Suhu (°C)", name: "suhu", step: "0.1", placeholder: "28.5" },
    { label: "Kelembaban (%)", name: "kelembaban", step: "0.1", placeholder: "72" },
    { label: "Amoniak (ppm)", name: "amoniak", step: "0.001", placeholder: "3.2" },
];

function SortIcon({ col, sortKey, sortDir }: { col: SortKey; sortKey: SortKey; sortDir: SortDir }) {
    if (col !== sortKey) return <ArrowUpDown className="w-3 h-3 text-gray-300" />;
    return sortDir === "asc"
        ? <ArrowUp className="w-3 h-3 text-green-600" />
        : <ArrowDown className="w-3 h-3 text-green-600" />;
}

function ChartTick({ x = 0, y = 0, index = 0, data }: {
    x?: number; y?: number; index?: number; data: ChartPoint[];
}) {
    const entry = data[index];
    if (!entry) return null;
    const prevEntry = index > 0 ? data[index - 1] : null;
    const showDate = !prevEntry || prevEntry.date !== entry.date;
    return (
        <g transform={`translate(${x},${y})`}>
            <text x={0} y={0} dy={14} textAnchor="middle" fill="#9ca3af" fontSize={11}>
                {entry.time}
            </text>
            {showDate && (
                <text x={0} y={0} dy={28} textAnchor="middle" fill="#6b7280" fontSize={9} fontWeight={600}>
                    {entry.date}
                </text>
            )}
        </g>
    );
}

function ChartTooltipContent({ active, payload }: {
    active?: boolean;
    payload?: { color?: string; name?: string; value?: number | string; payload?: ChartPoint }[];
}) {
    if (!active || !payload?.length) return null;
    const entry = payload[0]?.payload;
    return (
        <div style={{ backgroundColor: "#fff", border: "1px solid #e5e7eb", borderRadius: "12px", padding: "12px 16px", boxShadow: "0 4px 12px rgba(0,0,0,0.08)" }}>
            <p style={{ fontSize: 11, color: "#6b7280", marginBottom: 8, fontWeight: 600 }}>{entry?.fullTime}</p>
            {payload.map((p, i) => (
                <p key={i} style={{ fontSize: 12, color: p.color, margin: "2px 0" }}>
                    {p.name}: <strong>{typeof p.value === "number" ? p.value.toFixed(2) : p.value}</strong>
                </p>
            ))}
        </div>
    );
}

function SensorThSort({ col, label, sortKey, sortDir, onSort }: {
    col: SortKey; label: string; sortKey: SortKey; sortDir: SortDir; onSort: (key: SortKey) => void;
}) {
    return (
        <th
            className="py-2.5 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wide cursor-pointer select-none"
            onClick={() => onSort(col)}
        >
            <div className="flex items-center gap-1.5">
                {label}
                <SortIcon col={col} sortKey={sortKey} sortDir={sortDir} />
            </div>
        </th>
    );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

function getLocalNow() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    const hours = String(now.getHours()).padStart(2, "0");
    const minutes = String(now.getMinutes()).padStart(2, "0");
    return {
        tanggal: `${year}-${month}-${day}`,
        jam: `${hours}:${minutes}`,
    };
}

function get6hRange() {
    const now = new Date();
    const from = new Date(now.getTime() - 6 * 60 * 60 * 1000);
    return { start: from.toISOString(), end: now.toISOString() };
}

export default function SensorDataPage() {
    const { data: session, status } = useSession();
    const { isAdmin, isOwner, isPeternak } = useRole();

    // ── Kandang terpilih dari switcher navbar ─────────────────────────────────
    const selectedKandang = useKandangStore((s) => s.selectedKandang);
    const kandangLoading = useKandangStore((s) => s.isLoading);
    const kandangId = selectedKandang?.id;

    // ── TABLE filter state (collapsible panel, independent of chart) ─────────
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [sortKey, setSortKey] = useState<SortKey>("timestamp");
    const [sortDir, setSortDir] = useState<SortDir>("desc");
    const [hariKeFilter, setHariKeFilter] = useState("");
    const [startInput, setStartInput] = useState("");
    const [endInput, setEndInput] = useState("");
    const [appliedStart, setAppliedStart] = useState("");
    const [appliedEnd, setAppliedEnd] = useState("");
    const [showFilters, setShowFilters] = useState(false);
    const [exportingCSV, setExportingCSV] = useState(false);

    const handleExportCSV = async () => {
        if (!kandangId) return;
        setExportingCSV(true);
        try {
            const blob = await sensorDataApi.exportCsv(
                {
                    start_time: appliedStart || undefined,
                    end_time: appliedEnd || undefined,
                    kandang_id: kandangId,
                },
                (session as { accessToken?: string })?.accessToken
            );
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            const kName = (selectedKandang?.code || selectedKandang?.name || "kandang")
                .replace(/[^\w\s-]/g, "")
                .replace(/\s+/g, "_");
            const dateSuffix = appliedStart || appliedEnd ? `_${startInput || "awal"}_${endInput || "akhir"}` : "";
            a.download = `sensor_data_${kName}${dateSuffix}.csv`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);
        } catch (err) {
            console.error("Gagal mengekspor CSV sensor:", err);
            alert("Gagal mengunduh CSV sensor.");
        } finally {
            setExportingCSV(false);
        }
    };

    const applyDateFilter = () => {
        setAppliedStart(startInput ? `${startInput}T00:00:00` : "");
        setAppliedEnd(endInput ? `${endInput}T23:59:59` : "");
        setCurrentPage(1);
    };
    const resetDateFilter = () => {
        setStartInput(""); setEndInput("");
        setAppliedStart(""); setAppliedEnd("");
        setHariKeFilter("");
        setCurrentPage(1);
    };
    const hasActiveFilter = !!(appliedStart || appliedEnd || hariKeFilter);

    // ── CHART filter state (preset buttons, independent of table) ─────────────
    const [chartPreset, setChartPreset] = useState<"6h" | "today" | "7d" | "30d" | "custom">("6h");
    const [chartCustomStart, setChartCustomStart] = useState("");
    const [chartCustomEnd, setChartCustomEnd] = useState("");
    const [chartAppliedStart, setChartAppliedStart] = useState(() => get6hRange().start);
    const [chartAppliedEnd, setChartAppliedEnd] = useState(() => get6hRange().end);

    const applyPreset = useCallback((preset: "6h" | "today" | "7d" | "30d" | "custom") => {
        setChartPreset(preset);
        if (preset === "custom") return;
        if (preset === "6h") {
            const r = get6hRange();
            setChartAppliedStart(r.start); setChartAppliedEnd(r.end);
            return;
        }
        const now = new Date();
        const todayStr = now.toISOString().split("T")[0];
        let startStr = todayStr;
        if (preset === "7d") {
            const d = new Date(now); d.setDate(d.getDate() - 6);
            startStr = d.toISOString().split("T")[0];
        } else if (preset === "30d") {
            startStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
        }
        setChartAppliedStart(`${startStr}T00:00:00`);
        setChartAppliedEnd(`${todayStr}T23:59:59`);
    }, []);
    const applyChartCustom = () => {
        setChartAppliedStart(chartCustomStart ? `${chartCustomStart}T00:00:00` : "");
        setChartAppliedEnd(chartCustomEnd ? `${chartCustomEnd}T23:59:59` : "");
    };

    // Table data (paginated, uses table-specific filter)
    const { data: sensorData, loading, isFetching, error, refetch } = useSensorData({
        page: currentPage,
        page_size: pageSize,
        start_date: appliedStart || undefined,
        end_date: appliedEnd || undefined,
        kandang_id: kandangId,
    });

    // Chart data (large fetch, uses chart-specific filter)
    const { data: chartApiData, loading: chartLoading, refetch: refetchChart } = useSensorData({
        page: 1,
        page_size: 500,
        start_date: chartAppliedStart || undefined,
        end_date: chartAppliedEnd || undefined,
        kandang_id: kandangId,
    });

    const { total: todayDeathTotal } = useTodayDeathTotal(kandangId);
    const { data: todayLog } = useTodayDailyLog(kandangId);

    const { mutate: createSensorData, loading: creating } = useCreateSensorData();

    const chartPresetRef = useRef(chartPreset);

    useEffect(() => {
        chartPresetRef.current = chartPreset;
    }, [chartPreset]);

    const handleNewData = useCallback(() => {
        refetch();
        if (chartPresetRef.current !== "custom") {
            // Re-apply preset to update date range, useSensorData auto-refetches on param change
            applyPreset(chartPresetRef.current);
        } else {
            refetchChart();
        }
    }, [refetch, refetchChart, applyPreset]);
    const { connected, liveReadings, lastReceived } = useLiveSensorData(handleNewData);

    // ── Form / Edit state ─────────────────────────────────────────────────────
    const [activeTab, setActiveTab] = useState<"charts" | "table">("charts");
    const [showForm, setShowForm] = useState(false);
    const [formData, setFormData] = useState(() => {
        const { tanggal, jam } = getLocalNow();
        return {
            hari_ke: "",
            tanggal,
            jam,
            suhu: "",
            kelembaban: "",
            amoniak: "",
        };
    });
    const [formError, setFormError] = useState("");
    const [formSuccess, setFormSuccess] = useState("");

    // ── Merge live WS data ────────────────────────────────────────────────────
    const total = sensorData?.total ?? 0;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));

    const rawData = useMemo<SensorRow[]>(() => {
        const apiData = sensorData?.items ?? [];
        if (liveReadings.length === 0 || currentPage !== 1) return apiData;
        const apiIds = new Set(apiData.map((r) => r.id));
        const uniqueLive = liveReadings.filter(lr => !apiIds.has(lr.id));
        return [...uniqueLive, ...apiData];
    }, [sensorData?.items, liveReadings, currentPage]);

    const canInput = isAdmin || isOwner || isPeternak;

    // ── Sort + filter pipeline (client-side on current page) ─────────────────
    const processedData = useMemo(() => {
        let data = [...rawData];

        // Hari ke filter
        if (hariKeFilter.trim()) {
            data = data.filter((r) => String(r.hari_ke) === hariKeFilter.trim());
        }

        // Sort
        data.sort((a, b) => {
            const av = sortKey === "timestamp" ? new Date(a.timestamp).getTime() : Number(a[sortKey] ?? 0);
            const bv = sortKey === "timestamp" ? new Date(b.timestamp).getTime() : Number(b[sortKey] ?? 0);
            return sortDir === "asc" ? (av > bv ? 1 : -1) : (av < bv ? 1 : -1);
        });

        return data;
    }, [rawData, hariKeFilter, sortKey, sortDir]);

    const handleSort = (key: SortKey) => {
        if (sortKey === key) setSortDir(d => d === "asc" ? "desc" : "asc");
        else { setSortKey(key); setSortDir("desc"); }
    };

    // ── Stats ─────────────────────────────────────────────────────────────────
    const stats = rawData.length > 0 ? {
        avgSuhu: (rawData.reduce((a, b) => a + (b.suhu || 0), 0) / rawData.length).toFixed(1),
        minSuhu: Math.min(...rawData.map((r) => r.suhu || 0)).toFixed(1),
        maxSuhu: Math.max(...rawData.map((r) => r.suhu || 0)).toFixed(1),
        avgHum: (rawData.reduce((a, b) => a + (b.kelembaban || 0), 0) / rawData.length).toFixed(1),
        avgAmmo: (rawData.reduce((a, b) => a + (b.amoniak || 0), 0) / rawData.length).toFixed(3),
        latestPopulasi: rawData[0]?.populasi,
        totalDeath: rawData.reduce((a, b) => a + (b.death || 0), 0),
    } : null;

    const effectivePopulasi = stats?.latestPopulasi != null
        ? stats.latestPopulasi
        : todayLog?.populasi != null
            ? Math.max(0, todayLog.populasi - (todayDeathTotal || 0))
            : null;

    // ── Chart data (uses large-page fetch + live readings) ───────────────────
    const chartData = useMemo<ChartPoint[]>(() => {
        const apiItems: SensorData[] = chartApiData?.items ?? [];
        const apiIds = new Set(apiItems.map((r) => r.id));
        const uniqueLive = liveReadings.filter(lr => !apiIds.has(lr.id));
        const merged: SensorRow[] = [...uniqueLive, ...apiItems];
        return [...merged].reverse().map((row) => {
            const d = new Date(row.timestamp);
            return {
                time: d.toLocaleString("id-ID", { hour: "2-digit", minute: "2-digit" }),
                date: d.toLocaleString("id-ID", { day: "2-digit", month: "short" }),
                fullTime: d.toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }),
                suhu: row.suhu, kelembaban: row.kelembaban, amoniak: row.amoniak,
                populasi: row.populasi, death: row.death ?? 0,
                pakan: row.pakan ?? 0, minum: row.minum ?? 0,
            };
        });
    }, [chartApiData?.items, liveReadings]);

    // Auto-expand chart range when IoT is offline and no data in the current narrow window.
    // Only triggers once per mount — respects manual preset changes after that.
    const hasAutoExpanded = useRef(false);
    // Reset pagination & status auto-expand setiap kali kandang berganti
    useEffect(() => {
        const id = setTimeout(() => {
            setCurrentPage(1);
            hasAutoExpanded.current = false;
        }, 0);
        return () => clearTimeout(id);
    }, [kandangId]);
    useEffect(() => {
        if (chartLoading) return;
        if (chartData.length === 0 && (chartPreset === "6h" || chartPreset === "today") && !hasAutoExpanded.current) {
            hasAutoExpanded.current = true;
            const id = setTimeout(() => applyPreset("7d"), 0);
            return () => clearTimeout(id);
        }
    }, [chartLoading, chartData.length, chartPreset, applyPreset]);

    // Date range label for chart subtitle
    const chartDateRange = useMemo(() => {
        if (chartData.length === 0) return "";
        const first = chartData[0];
        const last = chartData[chartData.length - 1];
        if (first.date === last.date) return first.date;
        return `${first.date} – ${last.date}`;
    }, [chartData]);

    // ── Handlers ──────────────────────────────────────────────────────────────
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setFormError("");

        // Parse waktu lokal input user ke ISO UTC string
        let timestampIso = new Date().toISOString();
        if (formData.tanggal && formData.jam) {
            const timePart = formData.jam.length === 5 ? `${formData.jam}:00` : formData.jam;
            const localDate = new Date(`${formData.tanggal}T${timePart}`);
            if (!isNaN(localDate.getTime())) {
                const nowTime = Date.now() + 2 * 60 * 1000;
                if (localDate.getTime() > nowTime) {
                    setFormError("Waktu pencatatan data sensor tidak boleh melebihi waktu saat ini.");
                    return;
                }
                timestampIso = localDate.toISOString();
            }
        }

        const hariKeVal = parseInt(formData.hari_ke, 10);
        if (isNaN(hariKeVal) || hariKeVal < 1) {
            setFormError("Hari ke- harus berupa angka bulat minimal 1.");
            return;
        }

        const payload = {
            timestamp: timestampIso,
            hari_ke: hariKeVal,
            suhu: parseFloat(formData.suhu) || 0,
            kelembaban: parseFloat(formData.kelembaban) || 0,
            amoniak: parseFloat(formData.amoniak) || 0,
        };
        const result = await createSensorData(payload, kandangId);
        if (result.success) {
            setFormSuccess("Data sensor berhasil disimpan!");
            setShowForm(false);
            const { tanggal, jam } = getLocalNow();
            setFormData({ hari_ke: "", tanggal, jam, suhu: "", kelembaban: "", amoniak: "" });
            refetch();
        } else {
            let msg = result.error || "Gagal menyimpan data";
            if (msg.includes("403") || msg.toLowerCase().includes("akses ditolak") || msg.toLowerCase().includes("forbidden")) {
                msg = "Akses ditolak (403): Anda tidak memiliki izin untuk menginput data sensor ke kandang ini.";
            } else if (msg.includes("404") || msg.toLowerCase().includes("tidak ditemukan")) {
                msg = "Kandang tidak ditemukan (404): Periksa kembali kandang yang dipilih.";
            }
            setFormError(msg);
        }
    };


    const formatTimestamp = (ts: string) => {
        try {
            return new Date(ts).toLocaleString("id-ID", {
                year: "numeric",
                month: "2-digit",
                day: "2-digit",
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
                hour12: false,
            });
        } catch {
            return ts;
        }
    };

    // ── Loading / Empty guards ─────────────────────────────────────────────────
    if (status === "loading" || kandangLoading) {
        return (
            <div className="flex justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600" />
            </div>
        );
    }

    if (!selectedKandang) {
        return (
            <div className="flex justify-center py-12">
                <Card>
                    <CardContent className="py-12 text-center">
                        <p className="text-gray-500">Belum ada kandang. Hubungi admin untuk setup kandang.</p>
                    </CardContent>
                </Card>
            </div>
        );
    }

    return (
        <div className="space-y-6">

            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                <div>
                    <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Data Sensor</h1>
                    <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                        <p className="text-sm text-gray-400">{selectedKandang.name}</p>
                        <span className="text-gray-300">·</span>
                        <span className={`flex items-center gap-1.5 text-xs ${connected ? "text-green-600" : "text-gray-400"}`}>
                            <span className="relative flex h-2 w-2">
                                {connected && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />}
                                <span className={`relative inline-flex rounded-full h-2 w-2 ${connected ? "bg-green-500" : "bg-gray-400"}`} />
                            </span>
                            {connected ? "Live" : "Connecting..."}
                        </span>
                        {lastReceived && (
                            <span className="text-xs text-gray-400">
                                Update: {lastReceived.toLocaleTimeString("id-ID")}
                            </span>
                        )}
                    </div>
                </div>
                <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
                    {/* Tab toggle */}
                    <div className="flex bg-gray-100 rounded-xl p-1 gap-0.5">
                        <button
                            onClick={() => setActiveTab("charts")}
                            className={`flex items-center gap-2 px-3 sm:px-3.5 py-1.5 rounded-lg text-sm font-medium transition-all ${activeTab === "charts" ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-700"}`}
                        >
                            <TrendingUp className="w-4 h-4" /> Grafik
                        </button>
                        <button
                            onClick={() => setActiveTab("table")}
                            className={`flex items-center gap-2 px-3 sm:px-3.5 py-1.5 rounded-lg text-sm font-medium transition-all ${activeTab === "table" ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-700"}`}
                        >
                            <Table2 className="w-4 h-4" /> Tabel
                        </button>
                    </div>
                    {canInput && (
                        <Button
                            onClick={() => {
                                if (!showForm) {
                                    const { tanggal, jam } = getLocalNow();
                                    setFormData(prev => ({ ...prev, tanggal, jam }));
                                    setFormError("");
                                    setFormSuccess("");
                                }
                                setShowForm(!showForm);
                            }}
                            className="text-xs sm:text-sm"
                        >
                            {showForm ? "Tutup" : "+ Input Manual"}
                        </Button>
                    )}
                    <Button
                        variant="secondary"
                        onClick={handleExportCSV}
                        disabled={exportingCSV || !kandangId}
                        className="flex items-center gap-1.5 text-xs sm:text-sm"
                    >
                        <Download className={`w-3.5 h-3.5 ${exportingCSV ? "animate-spin" : ""}`} />
                        {exportingCSV ? "Mengekspor..." : "Ekspor CSV"}
                    </Button>
                </div>
            </div>

            {/* Stats */}
            {stats && (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                    <StatCard label="Avg Suhu" value={stats.avgSuhu} unit="°C"
                        sub={`${stats.minSuhu} – ${stats.maxSuhu}°C`}
                        icon={<Thermometer className="w-4 h-4" />}
                        iconBg="bg-amber-50" iconColor="text-amber-500" topBar="bg-amber-400" />
                    <StatCard label="Avg Kelembaban" value={stats.avgHum} unit="%"
                        icon={<Droplets className="w-4 h-4" />}
                        iconBg="bg-sky-50" iconColor="text-sky-500" topBar="bg-sky-400" />
                    <StatCard label="Avg Amoniak" value={stats.avgAmmo} unit="ppm"
                        icon={<Wind className="w-4 h-4" />}
                        iconBg="bg-orange-50" iconColor="text-orange-500" topBar="bg-orange-400" />
                    <StatCard label="Populasi" value={effectivePopulasi != null ? effectivePopulasi.toLocaleString() : "-"} unit="ekor"
                        icon={<Users className="w-4 h-4" />}
                        iconBg="bg-emerald-50" iconColor="text-emerald-500" topBar="bg-emerald-400" />
                    <StatCard label="Kematian Hari Ini" value={String(todayDeathTotal)} unit="ekor"
                        icon={<HeartCrack className="w-4 h-4" />}
                        iconBg="bg-red-50" iconColor="text-red-500" topBar="bg-red-400" />
                    <StatCard label="Total Data" value={String(total)}
                        icon={<Database className="w-4 h-4" />}
                        iconBg="bg-violet-50" iconColor="text-violet-500" topBar="bg-violet-400" />
                </div>
            )}

            {/* Chart Preset Filter — only visible in charts tab */}
            {activeTab === "charts" && (
                <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-semibold text-gray-400 uppercase tracking-wide mr-1">Periode:</span>
                    {([
                        { id: "6h", label: "6 Jam" },
                        { id: "today", label: "Hari ini" },
                        { id: "7d", label: "7 Hari" },
                        { id: "30d", label: "Bulan ini" },
                        { id: "custom", label: "Custom" },
                    ] as const).map(p => (
                        <button
                            key={p.id}
                            onClick={() => applyPreset(p.id)}
                            className={`text-xs px-3 py-1.5 rounded-lg border font-medium transition-colors ${chartPreset === p.id ? "bg-green-600 text-white border-green-600" : "border-gray-200 text-gray-600 hover:bg-gray-50 bg-white"}`}
                        >
                            {p.label}
                        </button>
                    ))}
                    {chartPreset === "custom" && (
                        <div className="flex flex-wrap items-center gap-2 sm:ml-1">
                            <input type="date" value={chartCustomStart} onChange={e => setChartCustomStart(e.target.value)}
                                className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-green-500/30 text-gray-600" />
                            <span className="text-gray-300">–</span>
                            <input type="date" value={chartCustomEnd} onChange={e => setChartCustomEnd(e.target.value)}
                                className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-green-500/30 text-gray-600" />
                            <button onClick={applyChartCustom}
                                className="text-xs bg-green-600 hover:bg-green-700 text-white px-3 py-1.5 rounded-lg transition-colors">
                                Terapkan
                            </button>
                        </div>
                    )}
                    {chartPreset !== "6h" && (
                        <button onClick={() => applyPreset("6h")}
                            className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700 border border-gray-200 bg-white px-2.5 py-1.5 rounded-lg transition-colors">
                            <RotateCcw className="w-3 h-3" /> Reset
                        </button>
                    )}
                </div>
            )}

            {/* Success */}
            {formSuccess && (
                <div className="p-4 bg-green-50 border border-green-200 rounded-xl flex items-center justify-between">
                    <p className="text-green-700 text-sm">{formSuccess}</p>
                    <button onClick={() => setFormSuccess("")}><X className="w-4 h-4 text-green-600" /></button>
                </div>
            )}

            {/* Input Form */}
            {showForm && (
                <Card>
                    <CardHeader className="border-b border-gray-100">
                        <div className="flex items-center justify-between gap-4">
                            <CardTitle className="text-base">Input Data Sensor Manual</CardTitle>
                        </div>
                    </CardHeader>
                    <CardContent className="pt-4">
                        <form onSubmit={handleSubmit} className="space-y-4">
                            {formError && (
                                <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                                    <p className="text-red-700 text-sm">{formError}</p>
                                </div>
                            )}
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1.5">Hari Ke-</label>
                                    <Input
                                        type="number"
                                        min={1}
                                        step={1}
                                        name="hari_ke"
                                        value={formData.hari_ke}
                                        onChange={e => {
                                            const val = e.target.value;
                                            if (val === "" || parseInt(val, 10) >= 1) {
                                                setFormData({ ...formData, hari_ke: val });
                                            }
                                        }}
                                        placeholder="1"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1.5">Tanggal</label>
                                    <Input
                                        type="date"
                                        name="tanggal"
                                        max={getLocalNow().tanggal}
                                        value={formData.tanggal}
                                        onChange={e => setFormData({ ...formData, tanggal: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1.5">Jam</label>
                                    <Input
                                        type="time"
                                        name="jam"
                                        max={formData.tanggal === getLocalNow().tanggal ? getLocalNow().jam : undefined}
                                        value={formData.jam}
                                        onChange={e => setFormData({ ...formData, jam: e.target.value })}
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
{SENSOR_FIELDS.map(f => (
                                    <div key={f.name}>
                                        <label className="block text-sm font-medium text-gray-700 mb-1.5">{f.label}</label>
                                        <Input type="number" step={f.step} name={f.name} value={formData[f.name]} onChange={e => setFormData(prev => ({ ...prev, [f.name]: e.target.value }))} placeholder={f.placeholder} />
                                    </div>
                                ))}
                            </div>
                            <div className="flex justify-end gap-3 pt-2">
                                <Button type="button" variant="secondary" onClick={() => setShowForm(false)}>Batal</Button>
                                <Button type="submit" disabled={creating}>{creating ? "Menyimpan..." : "Simpan Data"}</Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            )}

            {/* Error */}
            {error && !loading && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-xl">
                    <p className="text-red-700 text-sm">{error}</p>
                </div>
            )}

            {/* ── CHARTS VIEW ──────────────────────────────────────────────── */}
            {activeTab === "charts" && (
                chartLoading ? (
                    <div className="flex justify-center py-8">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600" />
                    </div>
                ) : chartData.length === 0 ? (
                    <Card>
                        <CardContent className="py-12 text-center">
                            <TrendingUp className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                            <p className="text-sm text-gray-400">Belum ada data untuk ditampilkan</p>
                        </CardContent>
                    </Card>
                ) : (
                    <div className="space-y-5">
                        {/* Suhu & Kelembaban */}
                        <Card>
                            <CardHeader className="border-b border-gray-100">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4">
                                    <div>
                                        <CardTitle className="text-base">Suhu & Kelembaban</CardTitle>
                                        {chartDateRange && <p className="text-[11px] text-gray-400 mt-0.5">{chartDateRange}</p>}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs text-gray-500">
                                        <span className="flex items-center gap-2">
                                            <span className="w-3 h-1 rounded-full bg-orange-400 inline-block" />
                                            Suhu (°C)
                                        </span>
                                        <span className="flex items-center gap-2">
                                            <span className="w-3 h-1 rounded-full bg-blue-400 inline-block" />
                                            Kelembaban (%)
                                        </span>
                                    </div>
                                </div>
                            </CardHeader>
                            <CardContent className="pt-4">
                                <ResponsiveContainer width="100%" height={300}>
                                    <AreaChart data={chartData} margin={{ top: 5, right: 20, left: 0, bottom: 25 }}>
                                        <defs>
                                            <linearGradient id="gSuhu" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#f97316" stopOpacity={0.12} />
                                                <stop offset="95%" stopColor="#f97316" stopOpacity={0} />
                                            </linearGradient>
                                            <linearGradient id="gHum" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.12} />
                                                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                                        <XAxis dataKey="time" tick={(props) => <ChartTick {...props} data={chartData} />} stroke="#d1d5db" height={45} interval="preserveStartEnd" />
                                        <YAxis yAxisId="s" domain={["auto", "auto"]} tick={{ fontSize: 11 }} stroke="#f97316" />
                                        <YAxis yAxisId="h" orientation="right" domain={[0, 100]} tick={{ fontSize: 11 }} stroke="#3b82f6" />
                                        <Tooltip content={<ChartTooltipContent />} />
                                        <Area yAxisId="s" type="monotone" dataKey="suhu" stroke="#f97316" strokeWidth={2} fill="url(#gSuhu)" name="Suhu (°C)" />
                                        <Area yAxisId="h" type="monotone" dataKey="kelembaban" stroke="#3b82f6" strokeWidth={2} fill="url(#gHum)" name="Kelembaban (%)" />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </CardContent>
                        </Card>

                        {/* Amoniak */}
                        <Card>
                            <CardHeader className="border-b border-gray-100">
                                <div className="flex items-center justify-between gap-4">
                                    <div>
                                        <CardTitle className="text-base">Level Amoniak (NH₃)</CardTitle>
                                        {chartDateRange && <p className="text-[11px] text-gray-400 mt-0.5">{chartDateRange}</p>}
                                    </div>
                                </div>
                            </CardHeader>
                            <CardContent className="pt-4">
                                <ResponsiveContainer width="100%" height={240}>
                                    <AreaChart data={chartData} margin={{ top: 5, right: 20, left: 0, bottom: 25 }}>
                                        <defs>
                                            <linearGradient id="gAmmo" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#ef4444" stopOpacity={0.15} />
                                                <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                                        <XAxis dataKey="time" tick={(props) => <ChartTick {...props} data={chartData} />} stroke="#d1d5db" height={45} interval="preserveStartEnd" />
                                        <YAxis tick={{ fontSize: 11 }} stroke="#d1d5db" />
                                        <Tooltip content={<ChartTooltipContent />} />
                                        <Area type="monotone" dataKey="amoniak" stroke="#ef4444" strokeWidth={2} fill="url(#gAmmo)" name="Amoniak (ppm)" dot={{ r: 3, fill: "#ef4444" }} />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </CardContent>
                        </Card>

                    </div>
                )
            )}

            {/* ── TABLE VIEW ───────────────────────────────────────────────── */}
            {activeTab === "table" && (
                <Card>
                    {/* Header: title + count (left) | filter toggle (right) */}
                    <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-4 border-b border-gray-100">
                        <div className="flex items-center gap-2">
                            <CardTitle className="text-base">Riwayat Data Sensor</CardTitle>
                            <span className="text-sm text-gray-400">{total.toLocaleString("id-ID")} data</span>
                            {hasActiveFilter && (
                                <span className="inline-flex items-center justify-center w-4 h-4 text-[10px] font-bold bg-green-600 text-white rounded-full">
                                    {[hariKeFilter, appliedStart || appliedEnd].filter(Boolean).length}
                                </span>
                            )}
                        </div>
                        <button
                            onClick={() => setShowFilters(v => !v)}
                            className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border transition-colors ${showFilters ? "bg-green-50 border-green-200 text-green-700" : "border-gray-200 text-gray-600 hover:bg-gray-50"}`}
                        >
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                            Filter
                            <ChevronDown className={`w-3 h-3 transition-transform duration-200 ${showFilters ? "rotate-180" : ""}`} />
                        </button>
                    </div>

                    {/* Collapsible filter panel */}
                    {showFilters && (
                        <div className="px-5 py-4 border-b border-gray-100 bg-gray-50/60">
                            <div className="flex flex-wrap gap-6 items-end">
                                {/* Hari ke */}
                                <div className="flex flex-col gap-1">
                                    <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide">Hari Ke-</span>
                                    <input
                                        type="number"
                                        min={1}
                                        step={1}
                                        value={hariKeFilter}
                                        onChange={e => {
                                            const val = e.target.value;
                                            if (val === "" || parseInt(val, 10) >= 1) {
                                                setHariKeFilter(val);
                                            }
                                        }}
                                        placeholder="contoh: 5"
                                        className="w-24 text-xs border border-gray-200 rounded-lg px-2.5 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-green-500/30 text-gray-600"
                                    />
                                </div>

                                {/* Rentang Waktu */}
                                <div className="flex flex-col gap-1">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <div className="flex flex-col gap-0.5">
                                            <span className="text-[10px] text-gray-400">Dari Tanggal</span>
                                            <input
                                                type="date"
                                                value={startInput}
                                                onChange={e => setStartInput(e.target.value)}
                                                className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-green-500/30 text-gray-600"
                                            />
                                        </div>
                                        <span className="text-gray-300 mt-4">–</span>
                                        <div className="flex flex-col gap-0.5">
                                            <span className="text-[10px] text-gray-400">Hingga Tanggal</span>
                                            <input
                                                type="date"
                                                value={endInput}
                                                onChange={e => setEndInput(e.target.value)}
                                                className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-green-500/30 text-gray-600"
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* Actions */}
                                <div className="flex items-end gap-2 pb-0.5">
                                    <button
                                        onClick={applyDateFilter}
                                        className="text-xs bg-green-600 hover:bg-green-700 text-white px-3 py-1.5 rounded-lg transition-colors"
                                    >
                                        Terapkan
                                    </button>
                                    {hasActiveFilter && (
                                        <button
                                            onClick={resetDateFilter}
                                            className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700 border border-gray-200 bg-white px-2.5 py-1.5 rounded-lg transition-colors"
                                        >
                                            <RotateCcw className="w-3 h-3" />
                                            Reset
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Thin progress bar during background refetch (page change) */}
                    <div className={`h-0.5 bg-green-500 transition-all duration-300 ${isFetching ? "opacity-100" : "opacity-0"}`}
                        style={{ width: isFetching ? "100%" : "0%" }} />

                    <CardContent className="p-0">
                        {!loading && processedData.length === 0 ? (
                            <div className="py-10 text-center">
                                <Table2 className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                                <p className="text-sm text-gray-400">Tidak ada data yang sesuai</p>
                            </div>
                        ) : loading ? (
                            <div className="py-16 flex items-center justify-center">
                                <div className="animate-spin rounded-full h-7 w-7 border-b-2 border-green-600" />
                            </div>
                        ) : (
                            <div className="overflow-x-auto relative">
                                <table className="w-full min-w-[720px] text-sm">
                                    <thead>
                                        <tr className="bg-gray-50/80">
                                            <SensorThSort col="hari_ke" label="Hari" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                                            <SensorThSort col="timestamp" label="Waktu" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                                            <SensorThSort col="suhu" label="Suhu" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                                            <SensorThSort col="kelembaban" label="Kelembaban" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                                            <SensorThSort col="amoniak" label="Amoniak (ppm)" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                                            <SensorThSort col="populasi" label="Populasi" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-50">
                                        {processedData.map((row) => (
                                            <tr key={row.id} className="hover:bg-gray-50/60 transition-colors">
                                                <td className="py-3 px-4 text-sm text-gray-600">H-{row.hari_ke}</td>
                                                <td className="py-3 px-4 text-xs text-gray-500 whitespace-nowrap">{formatTimestamp(row.timestamp)}</td>
                                                <td className={`py-3 px-4 font-medium ${row.suhu > 32 ? "text-red-600" : "text-gray-800"}`}>
                                                    {row.suhu?.toFixed(1)}°C
                                                </td>
                                                <td className="py-3 px-4 text-gray-700">{row.kelembaban?.toFixed(1)}%</td>
                                                <td className={`py-3 px-4 font-medium tabular-nums ${row.amoniak > 10 ? "text-red-600" : "text-gray-800"}`}>
                                                    {typeof row.amoniak === "number" ? row.amoniak.toFixed(3) : "-"}
                                                </td>
                                                <td className="py-3 px-4 text-gray-700">{row.populasi?.toLocaleString() || "-"}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {/* Pagination */}
                        {!loading && totalPages >= 1 && (
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-4 sm:py-6 border-t border-gray-100">
                                {/* Left: info + per-page */}
                                <div className="flex flex-wrap items-center gap-3">
                                    <p className="text-xs text-gray-400">
                                        Halaman <span className="font-semibold text-gray-700">{currentPage}</span> dari{" "}
                                        <span className="font-semibold text-gray-700">{totalPages}</span>
                                        {" "}· {total.toLocaleString("id-ID")} total
                                    </p>
                                    <div className="flex items-center gap-1.5 text-xs text-gray-400">
                                        <span>Tampilkan</span>
                                        <select
                                            value={pageSize}
                                            onChange={e => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
                                            className="border border-gray-200 rounded-lg px-2 py-1 text-xs text-gray-600 focus:outline-none focus:ring-2 focus:ring-green-500/30"
                                        >
                                            {PAGE_SIZE_OPTIONS.map(s => (
                                                <option key={s} value={s}>{s}</option>
                                            ))}
                                        </select>
                                        <span>baris</span>
                                    </div>
                                </div>
                                <div className="flex flex-wrap items-center gap-1">
                                    <button
                                        onClick={() => setCurrentPage(1)}
                                        disabled={currentPage === 1}
                                        className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                                    >
                                        <ChevronsLeft className="w-4 h-4" />
                                    </button>
                                    <button
                                        onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                        disabled={currentPage === 1}
                                        className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                                    >
                                        <ChevronLeft className="w-4 h-4" />
                                    </button>
                                    {/* Page numbers */}
                                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                                        const start = Math.max(1, Math.min(currentPage - 2, totalPages - 4));
                                        const page = start + i;
                                        return (
                                            <button
                                                key={page}
                                                onClick={() => setCurrentPage(page)}
                                                className={`w-8 h-8 text-xs rounded-lg font-medium transition-colors ${page === currentPage
                                                    ? "bg-green-600 text-white"
                                                    : "text-gray-600 hover:bg-gray-100"
                                                    }`}
                                            >
                                                {page}
                                            </button>
                                        );
                                    })}
                                    <button
                                        onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                                        disabled={currentPage === totalPages}
                                        className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                                    >
                                        <ChevronRight className="w-4 h-4" />
                                    </button>
                                    <button
                                        onClick={() => setCurrentPage(totalPages)}
                                        disabled={currentPage === totalPages}
                                        className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                                    >
                                        <ChevronsRight className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>
            )}

            {/* Edit Modal */}
        </div>
    );
}
