import { useState } from "react";
import { Package, ShieldCheck, Upload } from "lucide-react";

import { Button, PageHeader } from "@/components";
import { useAdminAccess } from "@/hooks";
import { __ } from "@/i18n";
import { useGetInstalledPluginsQuery } from "@/state/slices/api/system";

import {
	InstalledPluginsTable,
	PluginTabs,
	PluginUploadPanel,
} from "./components";
import type { PluginTabItem, TabId } from "./types";

function PluginsPage() {
	const { canManagePlugins, isLoading: isAuthLoading } = useAdminAccess();
	const [userSelectedTab, setUserSelectedTab] = useState<TabId | null>(null);
	const [showUpload, setShowUpload] = useState(false);

	const {
		data: pluginsResponse,
		isLoading: isPluginsLoading,
		isError: isPluginsError,
		error: pluginsError,
		refetch,
	} = useGetInstalledPluginsQuery();

	const pluginsPayload = pluginsResponse?.data;
	const regularPlugins = pluginsPayload?.regular ?? [];
	const mustUsePlugins = pluginsPayload?.mustUse ?? [];

	const hasRegular = regularPlugins.length > 0;
	const hasMustUse = mustUsePlugins.length > 0;
	const hasAnyPlugins = hasRegular || hasMustUse;
	const shouldShowTabs = hasMustUse;

	// Derive the active tab from available inventory and user choice without cascading effect renders
	const activeTab: TabId = (() => {
		if (userSelectedTab === "must_use" && hasMustUse) {
			return "must_use";
		}
		if (userSelectedTab === "installed" && (hasRegular || !hasMustUse)) {
			return "installed";
		}
		// Default resolution when user hasn't selected or selection became unavailable:
		if (!hasRegular && hasMustUse) {
			return "must_use";
		}
		return "installed";
	})();

	const tabs: PluginTabItem[] = [
		{
			id: "installed",
			label: __("Installed"),
			count: regularPlugins.length,
		},
		{
			id: "must_use",
			label: __("Must-Use"),
			count: mustUsePlugins.length,
		},
	];

	/* ─── Loading Authentication ─── */
	if (isAuthLoading) {
		return (
			<div className="plugins-page-loading">
				<div className="plugins-page-loading-spinner" />
			</div>
		);
	}

	/* ─── Non-admin gate ─── */
	if (!canManagePlugins) {
		return (
			<div className="plugins-page-gate">
				<div className="plugins-page-gate-icon">
					<ShieldCheck size={28} />
				</div>
				<h2 className="plugins-page-gate-title">
					{__("Admin access required")}
				</h2>
				<p className="plugins-page-gate-copy">
					{__(
						"Only administrator accounts can inspect, manage, and configure installed plugins."
					)}
				</p>
			</div>
		);
	}

	return (
		<div className="plugins-page space-y-6">
			{/* Page Header */}
			<PageHeader
				className="plugins-page-header"
				title={__("Plugins")}
				description={__("Manage the plugins installed on this server.")}
				actions={
					<div className="plugins-page-actions">
						<Button
							variant={showUpload ? "secondary" : "primary"}
							onClick={() => setShowUpload((prev) => !prev)}
							className="plugins-page-action inline-flex items-center gap-1.5"
						>
							<Upload size={16} />
							<span>
								{showUpload
									? __("Close Uploader")
									: __("Upload Plugin")}
							</span>
						</Button>
					</div>
				}
			/>

			{showUpload && (
				<PluginUploadPanel
					uploadLimit={pluginsPayload?.uploadLimit}
					onInstalled={() => setShowUpload(false)}
				/>
			)}

			{/* Main Content */}
			{isPluginsLoading ? (
				<InstalledPluginsTable
					plugins={regularPlugins}
					type="regular"
					isLoading
				/>
			) : isPluginsError ? (
				/* Error state handled by table */
				<InstalledPluginsTable
					plugins={[]}
					type="regular"
					isLoading={false}
					isError={true}
					error={pluginsError}
					onRetry={refetch}
				/>
			) : !hasAnyPlugins ? (
				/* First-Use Empty State: no regular and no must-use plugins */
				<div className="py-14 sm:py-20 text-center max-w-md mx-auto">
					<div
						className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-surface-alt border border-stroke/70 text-text-muted"
						aria-hidden="true"
					>
						<Package size={22} />
					</div>
					<h3 className="text-base font-semibold text-heading">
						{__("No plugins installed yet")}
					</h3>
					<p className="mt-2 text-xs sm:text-sm text-text-muted leading-relaxed">
						{__("Upload a plugin ZIP file to get started.")}
					</p>
					{!showUpload && (
						<div className="mt-5 flex flex-col items-stretch justify-center gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
							<Button
								onClick={() => setShowUpload(true)}
								className="plugins-page-action inline-flex items-center gap-1.5"
							>
								<Upload size={16} />
								<span>{__("Upload Plugin")}</span>
							</Button>
						</div>
					)}
				</div>
			) : (
				/* Populated Views */
				<div className="space-y-4">
					{/* Tab Bar - Only rendered when must-use plugins exist */}
					{shouldShowTabs && (
						<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
							<PluginTabs
								activeTab={activeTab}
								onTabChange={setUserSelectedTab}
								tabs={tabs}
							/>
						</div>
					)}

					{/* Must-Use Tab Hint */}
					{shouldShowTabs && activeTab === "must_use" && (
						<p className="text-xs text-text-muted">
							{__(
								"Must-use plugins are managed by the server administrator and load automatically on every request. They cannot be activated, deactivated, or deleted from the dashboard."
							)}
						</p>
					)}

					{/* Tab 1: Regular Installed Plugins */}
					{activeTab === "installed" && (
						<InstalledPluginsTable
							plugins={regularPlugins}
							type="regular"
							isLoading={isPluginsLoading}
							isError={isPluginsError}
							error={pluginsError}
							onRetry={refetch}
						/>
					)}

					{/* Tab 2: Must-Use Plugins */}
					{activeTab === "must_use" && (
						<InstalledPluginsTable
							plugins={mustUsePlugins}
							type="must_use"
							isLoading={isPluginsLoading}
							isError={isPluginsError}
							error={pluginsError}
							onRetry={refetch}
						/>
					)}
				</div>
			)}
		</div>
	);
}

export default PluginsPage;
