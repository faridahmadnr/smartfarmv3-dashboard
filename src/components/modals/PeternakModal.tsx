"use client";

import { useState } from "react";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useCreatePeternak, useUpdatePeternak } from "@/hooks/useApi";
import { ApiError } from "@/lib/api";
import type { Peternak, PeternakCreatePayload, PeternakUpdatePayload } from "@/types";

interface PeternakModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: (message: string) => void;
    peternak?: Peternak | null;
}

interface PeternakFormProps {
    peternak?: Peternak | null;
    onClose: () => void;
    onSuccess: (message: string) => void;
}

function PeternakForm({ peternak, onClose, onSuccess }: PeternakFormProps) {
    const isEdit = !!peternak;
    const { mutate: createPeternak, loading: isCreating } = useCreatePeternak();
    const { mutate: updatePeternak, loading: isUpdating } = useUpdatePeternak();

    const [fullName, setFullName] = useState(peternak?.full_name ?? "");
    const [username, setUsername] = useState(peternak?.username ?? "");
    const [email, setEmail] = useState(peternak?.email ?? "");
    const [phone, setPhone] = useState(peternak?.phone ?? "");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    const [fieldErrors, setFieldErrors] = useState<{
        fullName?: string;
        username?: string;
        email?: string;
        phone?: string;
        password?: string;
        confirmPassword?: string;
        general?: string;
    }>({});

    const isLoading = isCreating || isUpdating;

    const validateForm = () => {
        const errors: typeof fieldErrors = {};

        const cleanFullName = fullName.trim();
        const cleanUsername = username.trim();
        const cleanEmail = email.trim();

        if (!cleanFullName) {
            errors.fullName = "Nama lengkap wajib diisi";
        }

        if (!cleanUsername) {
            errors.username = "Username wajib diisi";
        } else if (cleanUsername.length < 3) {
            errors.username = "Username minimal 3 karakter";
        } else if (cleanUsername.length > 50) {
            errors.username = "Username maksimal 50 karakter";
        }

        if (!cleanEmail) {
            errors.email = "Email wajib diisi";
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
            errors.email = "Format email tidak valid";
        }

        if (!isEdit) {
            if (!password) {
                errors.password = "Password wajib diisi";
            } else if (password.length < 8) {
                errors.password = "Password minimal 8 karakter";
            }

            if (!confirmPassword) {
                errors.confirmPassword = "Konfirmasi password wajib diisi";
            } else if (password !== confirmPassword) {
                errors.confirmPassword = "Konfirmasi password tidak cocok";
            }
        }

        setFieldErrors(errors);
        return Object.keys(errors).length === 0;
    };

    const handleApiError = (errorMsg?: string, rawErr?: unknown) => {
        const errors: typeof fieldErrors = {};
        const msg = errorMsg || "Terjadi kesalahan saat memproses data";

        if (rawErr instanceof ApiError) {
            const status = rawErr.status;
            const dataObj = rawErr.data as { detail?: string } | undefined;
            const errDetail = typeof dataObj?.detail === "string" ? dataObj.detail : rawErr.message;

            if (status === 400) {
                if (errDetail.toLowerCase().includes("username")) {
                    errors.username = "Username sudah digunakan oleh akun lain";
                } else if (errDetail.toLowerCase().includes("email")) {
                    errors.email = "Email sudah terdaftar pada sistem";
                } else {
                    errors.general = errDetail || "Data yang dikirim tidak valid (400)";
                }
            } else if (status === 403) {
                errors.general = "Anda tidak memiliki izin untuk mengelola peternak ini (403)";
            } else if (status === 404) {
                errors.general = "Data peternak tidak ditemukan (404)";
            } else if (status === 422) {
                if (rawErr.errors && rawErr.errors.length > 0) {
                    errors.general = `Validasi gagal: ${rawErr.errors.join(", ")}`;
                } else {
                    errors.general = "Format data tidak valid (422)";
                }
            } else {
                errors.general = errDetail || msg;
            }
        } else {
            // Fallback checking on message string
            if (msg.toLowerCase().includes("username")) {
                errors.username = "Username sudah digunakan oleh akun lain";
            } else if (msg.toLowerCase().includes("email")) {
                errors.email = "Email sudah terdaftar pada sistem";
            } else {
                errors.general = msg;
            }
        }

        setFieldErrors(errors);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (isLoading) return;

        if (!validateForm()) return;

        setFieldErrors({});

        const trimmedEmail = email.trim().toLowerCase();
        const trimmedUsername = username.trim();
        const trimmedFullName = fullName.trim();
        const cleanedPhone = phone.trim() ? phone.trim() : undefined;

        if (!isEdit) {
            const pwd = password;
            // Clear password from state immediately to avoid lingering in memory
            setPassword("");
            setConfirmPassword("");

            const payload: PeternakCreatePayload = {
                email: trimmedEmail,
                username: trimmedUsername,
                full_name: trimmedFullName,
                phone: cleanedPhone,
                password: pwd,
            };

            const result = await createPeternak(payload);
            if (result.success) {
                onSuccess("Peternak baru berhasil ditambahkan");
                onClose();
            } else {
                handleApiError(result.error, result.rawError);
            }
        } else {
            if (!peternak) return;
            const payload: PeternakUpdatePayload = {
                email: trimmedEmail,
                username: trimmedUsername,
                full_name: trimmedFullName,
                phone: cleanedPhone,
            };

            const result = await updatePeternak(peternak.id, payload);
            if (result.success) {
                onSuccess("Data peternak berhasil diperbarui");
                onClose();
            } else {
                handleApiError(result.error, result.rawError);
            }
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            {fieldErrors.general && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                    {fieldErrors.general}
                </div>
            )}

            <Input
                label="Nama Lengkap"
                placeholder="Contoh: Budi Santoso"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                error={fieldErrors.fullName}
                disabled={isLoading}
                required
            />

            <Input
                label="Username"
                placeholder="Contoh: budi_farm"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                error={fieldErrors.username}
                disabled={isLoading}
                required
            />

            <Input
                label="Email"
                type="email"
                placeholder="Contoh: budi@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                error={fieldErrors.email}
                disabled={isLoading}
                required
            />

            <Input
                label="No. HP / Telepon (Opsional)"
                type="tel"
                placeholder="Contoh: 08123456789"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                error={fieldErrors.phone}
                disabled={isLoading}
            />

            {!isEdit && (
                <>
                    <Input
                        label="Password"
                        type="password"
                        placeholder="Minimal 8 karakter"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        error={fieldErrors.password}
                        disabled={isLoading}
                        required
                    />

                    <Input
                        label="Konfirmasi Password"
                        type="password"
                        placeholder="Ulangi password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        error={fieldErrors.confirmPassword}
                        disabled={isLoading}
                        required
                    />
                </>
            )}

            <div className="flex justify-end gap-3 pt-3 border-t border-gray-100">
                <Button
                    type="button"
                    variant="secondary"
                    onClick={onClose}
                    disabled={isLoading}
                >
                    Batal
                </Button>
                <Button
                    type="submit"
                    variant="primary"
                    isLoading={isLoading}
                >
                    {isEdit ? "Simpan Perubahan" : "Tambah Peternak"}
                </Button>
            </div>
        </form>
    );
}

export function PeternakModal({
    isOpen,
    onClose,
    onSuccess,
    peternak = null,
}: PeternakModalProps) {
    if (!isOpen) return null;

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={peternak ? "Edit Data Peternak" : "Tambah Peternak Baru"}
        >
            <PeternakForm
                peternak={peternak}
                onClose={onClose}
                onSuccess={onSuccess}
            />
        </Modal>
    );
}
