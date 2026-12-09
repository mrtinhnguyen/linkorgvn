import { useRef, useState } from "react";
import { FileArchive, RefreshCw, Upload, X } from "lucide-react";

import { Button, useNotification } from "@/components";
import { __, sprintf } from "@/i18n";
import { cn, formatByteSize } from "@/shared/formatting";
import { useUploadPluginMutation } from "@/state/slices/api/system";

import type { PluginUploadLimit } from "../../types";

export interface PluginUploadPanelProps {
	/** Called after a ZIP archive installs successfully. */
	onInstalled?: () => void;

	/** Upload limit reported by the installed plugins endpoint. */
	uploadLimit?: PluginUploadLimit;
}

/** Installs a plugin from a local ZIP archive. */
export function PluginUploadPanel({
	onInstalled,
	uploadLimit,
}: PluginUploadPanelProps) {
	const notification = useNotification();
	const fileInputRef = useRef<HTMLInputElement>(null);
	const [selectedFile, setSelectedFile] = useState<File | null>(null);
	const [isDragging, setIsDragging] = useState(false);
	const [uploadPlugin, { isLoading: isUploading }] =
		useUploadPluginMutation();
	const maxUploadSizeFormatted = uploadLimit?.formatted ?? "2 MB";

	const validateAndSetFile = (file: File) => {
		if (!file.name.toLowerCase().endsWith(".zip")) {
			notification.error(__("Please select a valid .zip archive file."));
			return false;
		}
		setSelectedFile(file);
		return true;
	};

	const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		if (file) {
			validateAndSetFile(file);
		}
	};

	const handleClearFile = (e?: React.MouseEvent) => {
		if (e) {
			e.stopPropagation();
		}
		setSelectedFile(null);
		if (fileInputRef.current) {
			fileInputRef.current.value = "";
		}
	};

	const handleDragOver = (e: React.DragEvent) => {
		e.preventDefault();
		e.stopPropagation();
		if (!isDragging) {
			setIsDragging(true);
		}
	};

	const handleDragLeave = (e: React.DragEvent) => {
		e.preventDefault();
		e.stopPropagation();
		if (
			e.currentTarget &&
			e.relatedTarget &&
			e.currentTarget.contains(e.relatedTarget as Node)
		) {
			return;
		}
		setIsDragging(false);
	};

	const handleDrop = (e: React.DragEvent) => {
		e.preventDefault();
		e.stopPropagation();
		setIsDragging(false);
		const file = e.dataTransfer.files?.[0];
		if (file) {
			validateAndSetFile(file);
		}
	};

	const handleInstallZip = async (e: React.FormEvent) => {
		e.preventDefault();
		if (!selectedFile) {
			notification.error(__("Please select a .zip file to upload."));
			return;
		}

		const formData = new FormData();
		formData.append("plugin_zip", selectedFile);

		try {
			await uploadPlugin(formData).unwrap();
			notification.success(
				__("Plugin installed successfully. It is ready for activation.")
			);
			setSelectedFile(null);
			onInstalled?.();
		} catch (err: unknown) {
			const apiErr = err as { data?: { message?: string } };
			notification.error(
				apiErr?.data?.message ??
					__("Failed to install plugin from archive.")
			);
		}
	};

	return (
		<section
			aria-label={__("Install from ZIP")}
			className="plugins-upload-panel pb-6 border-b border-stroke/70 space-y-3"
		>
			<div>
				<h3 className="text-sm font-semibold text-heading">
					{__("Install from ZIP")}
				</h3>
				<p className="mt-1 text-xs text-text-muted leading-relaxed">
					{__(
						"Upload a plugin ZIP file to install it on this server."
					)}
				</p>
			</div>

			<form onSubmit={handleInstallZip} className="space-y-2 pt-1">
				{/* Hidden accessible file input */}
				<input
					ref={fileInputRef}
					id="plugin-zip-file-input"
					type="file"
					accept=".zip"
					onChange={handleFileSelect}
					className="sr-only"
					aria-label={__("Choose plugin ZIP file")}
					disabled={isUploading}
				/>

				{/* Selection Area + Install Now Action */}
				<div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
					{/* Purposeful File Selection Surface */}
					<div
						onDragOver={handleDragOver}
						onDragEnter={handleDragOver}
						onDragLeave={handleDragLeave}
						onDrop={handleDrop}
						className="min-w-0 flex-1 max-w-xl"
					>
						{!selectedFile ? (
							/* Empty Selection Surface */
							<div
								role="button"
								tabIndex={0}
								onClick={() => fileInputRef.current?.click()}
								onKeyDown={(e) => {
									if (e.key === "Enter" || e.key === " ") {
										e.preventDefault();
										fileInputRef.current?.click();
									}
								}}
								className={cn(
									"flex items-center justify-between gap-3 p-3 rounded-lg border border-dashed transition-all cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-accent select-none",
									isDragging
										? "border-accent bg-accent/[0.06] text-heading"
										: "border-stroke/80 bg-surface-alt/40 hover:bg-surface-alt hover:border-stroke"
								)}
								aria-label={__(
									"Select plugin ZIP archive. Click or drag and drop a file here."
								)}
							>
								<div className="flex items-center gap-3 min-w-0">
									<div
										className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-stroke/70 bg-surface text-text-muted"
										aria-hidden="true"
									>
										<FileArchive size={18} />
									</div>
									<div className="min-w-0 text-left">
										<div className="text-xs font-medium text-heading">
											{isDragging
												? __("Drop archive to select")
												: __("Select plugin archive")}
										</div>
										<div className="text-[11px] text-text-muted truncate">
											{__(
												"Drag and drop a .zip file or click to browse"
											)}
										</div>
									</div>
								</div>
								<Button
									type="button"
									variant="secondary"
									size="sm"
									className="shrink-0 pointer-events-none"
									tabIndex={-1}
								>
									{__("Choose File")}
								</Button>
							</div>
						) : (
							/* Populated Selection State */
							<div className="flex items-center justify-between gap-3 p-2.5 sm:p-3 rounded-lg border border-stroke bg-surface-alt/60">
								<div className="flex items-center gap-3 min-w-0 flex-1">
									<div
										className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-accent/30 bg-accent/10 text-accent"
										aria-hidden="true"
									>
										<FileArchive size={18} />
									</div>
									<div className="min-w-0 flex-1 text-left">
										<div
											className="text-xs font-semibold text-heading truncate"
											title={selectedFile.name}
										>
											{selectedFile.name}
										</div>
										<div className="text-[11px] text-text-muted">
											{formatByteSize(selectedFile.size)}
										</div>
									</div>
								</div>
								<div className="flex items-center gap-1.5 shrink-0">
									<Button
										type="button"
										variant="ghost"
										size="sm"
										onClick={() =>
											fileInputRef.current?.click()
										}
										disabled={isUploading}
										className="text-xs text-text-muted hover:text-heading h-8 px-2.5"
									>
										{__("Replace")}
									</Button>
									<Button
										type="button"
										variant="ghost"
										size="sm"
										onClick={handleClearFile}
										disabled={isUploading}
										aria-label={__("Clear selected file")}
										className="text-xs text-text-muted hover:text-red-500 hover:bg-red-500/10 h-8 w-8 p-0 inline-flex items-center justify-center"
									>
										<X size={15} />
									</Button>
								</div>
							</div>
						)}
					</div>

					{/* Install Now Button */}
					<Button
						type="submit"
						disabled={!selectedFile || isUploading}
						className="inline-flex items-center justify-center gap-1.5 shrink-0 self-stretch sm:self-auto h-[48px] px-4 font-medium"
					>
						{isUploading ? (
							<>
								<RefreshCw size={15} className="animate-spin" />
								<span>{__("Installing…")}</span>
							</>
						) : (
							<>
								<Upload size={15} />
								<span>{__("Install Now")}</span>
							</>
						)}
					</Button>
				</div>

				{/* Dynamic Limit Status Line */}
				<p className="text-xs text-text-muted">
					{sprintf(
						__("Maximum upload size: %s"),
						maxUploadSizeFormatted
					)}
				</p>
			</form>
		</section>
	);
}

export default PluginUploadPanel;
