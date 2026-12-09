import { useState } from "react";
import { Ban, ExternalLink, Flag, ShieldCheck, X } from "lucide-react";

import {
	Button,
	ConfirmDialog,
	PageHeader,
	RefreshButton,
	useNotification,
} from "@/components";
import { useAdminAccess } from "@/hooks";
import { __, sprintf } from "@/i18n";
import { extractErrorMessage } from "@/shared/errors";
import { cn, formatDateTimeValue } from "@/shared/formatting";
import {
	type AbuseReport,
	type AbuseReportStatus,
	useGetAbuseReportsQuery,
	useResolveAbuseReportMutation,
} from "@/state/slices/api";
import { getReportCategories } from "@/pages/report/categories";

type StatusFilter = AbuseReportStatus | "all";

function getStatusTabs(): Array<{ value: StatusFilter; label: string }> {
	return [
		{ value: "open", label: __("Waiting") },
		{ value: "resolved", label: __("Link disabled") },
		{ value: "dismissed", label: __("Dismissed") },
		{ value: "all", label: __("All") },
	];
}

function categoryLabel(value: string): string {
	return (
		getReportCategories().find((item) => item.value === value)?.label ??
		value
	);
}

/** Administrator review queue for public abuse reports. */
export function ReportsPage() {
	const { isAdmin, isLoading: isAccessLoading } = useAdminAccess();
	const notification = useNotification();
	const [status, setStatus] = useState<StatusFilter>("open");
	const [pending, setPending] = useState<{
		report: AbuseReport;
		action: "disable" | "dismiss";
	} | null>(null);
	const { data, isLoading, isFetching, refetch, error } =
		useGetAbuseReportsQuery({ status }, { skip: !isAdmin });
	const [resolveReport, { isLoading: isResolving }] =
		useResolveAbuseReportMutation();

	const confirm = async () => {
		if (!pending) {
			return;
		}

		try {
			await resolveReport({
				id: pending.report.id,
				action: pending.action,
			}).unwrap();
			notification.success(
				"disable" === pending.action
					? __("Link disabled and report resolved.")
					: __("Report dismissed.")
			);
		} catch (err) {
			notification.error(
				extractErrorMessage(err) ?? __("Could not update the report.")
			);
		} finally {
			setPending(null);
		}
	};

	if (!isAccessLoading && !isAdmin) {
		return (
			<div className="reports-page">
				<PageHeader
					title={__("Abuse reports")}
					description={__("Only administrators can review reports.")}
				/>
			</div>
		);
	}

	const items = data?.items ?? [];

	return (
		<div className="reports-page">
			<PageHeader
				title={__("Abuse reports")}
				description={__(
					"Reports about harmful short links sent through the public report form. Disable links that break the Terms of Use."
				)}
				actions={
					<RefreshButton
						label={__("Refresh reports")}
						onRefresh={() => refetch()}
						isRefreshing={isFetching}
					/>
				}
			/>

			<div className="reports-page-tabs" role="tablist">
				{getStatusTabs().map((tab) => (
					<button
						key={tab.value}
						type="button"
						role="tab"
						aria-selected={status === tab.value}
						className={cn(
							"reports-page-tab",
							status === tab.value && "reports-page-tab-active"
						)}
						onClick={() => setStatus(tab.value)}
					>
						{tab.label}
						{"open" === tab.value && data?.meta.openCount ? (
							<span className="reports-page-count">
								{data.meta.openCount}
							</span>
						) : null}
					</button>
				))}
			</div>

			{error ? (
				<p className="reports-page-empty" role="alert">
					{extractErrorMessage(error) ??
						__("Could not load reports.")}
				</p>
			) : isLoading ? (
				<p className="reports-page-empty">{__("Loading reports…")}</p>
			) : 0 === items.length ? (
				<div className="reports-page-empty">
					<ShieldCheck size={28} aria-hidden="true" />
					<p>{__("No reports here.")}</p>
				</div>
			) : (
				<ul className="reports-page-list">
					{items.map((report) => {
						const shortCode =
							report.link?.shortCode || report.shortCode;
						const destination =
							report.link?.destinationUrl ||
							report.destinationUrl;
						const linkActive = "active" === report.link?.status;

						return (
							<li key={report.id} className="reports-page-card">
								<div className="reports-page-card-head">
									<span className="reports-page-category">
										<Flag size={14} aria-hidden="true" />
										{categoryLabel(report.category)}
									</span>
									<time dateTime={report.createdAt}>
										{formatDateTimeValue(
											report.createdAt,
											report.createdAt
										)}
									</time>
								</div>
								<dl className="reports-page-facts">
									<dt>{__("Short link")}</dt>
									<dd>
										<a
											href={`/${shortCode}`}
											target="_blank"
											rel="noopener noreferrer nofollow"
										>
											/{shortCode}
											<ExternalLink
												size={12}
												aria-hidden="true"
											/>
										</a>
										{report.link ? (
											<span
												className={cn(
													"reports-page-link-status",
													linkActive &&
														"reports-page-link-status-active"
												)}
											>
												{linkActive
													? __("Active")
													: __("Not active")}
											</span>
										) : (
											<span className="reports-page-link-status">
												{__("Deleted")}
											</span>
										)}
									</dd>
									<dt>{__("Destination")}</dt>
									<dd className="reports-page-destination">
										{destination}
									</dd>
									{report.link?.ownerUsername ? (
										<>
											<dt>{__("Owner")}</dt>
											<dd>{report.link.ownerUsername}</dd>
										</>
									) : null}
									{report.details ? (
										<>
											<dt>{__("Details")}</dt>
											<dd className="reports-page-details">
												{report.details}
											</dd>
										</>
									) : null}
									<dt>{__("Reporter")}</dt>
									<dd>
										{report.reporterEmail ||
											__("Anonymous")}
										{report.ip ? ` · ${report.ip}` : ""}
									</dd>
									{"open" !== report.status ? (
										<>
											<dt>{__("Outcome")}</dt>
											<dd>
												{sprintf(
													"resolved" === report.status
														? __(
																"Link disabled by %1$s on %2$s"
															)
														: __(
																"Dismissed by %1$s on %2$s"
															),
													report.resolvedBy || "-",
													report.resolvedAt
														? formatDateTimeValue(
																report.resolvedAt,
																report.resolvedAt
															)
														: "-"
												)}
											</dd>
										</>
									) : null}
								</dl>
								{"open" === report.status ? (
									<div className="reports-page-actions">
										<Button
											size="sm"
											variant="danger"
											onClick={() =>
												setPending({
													report,
													action: "disable",
												})
											}
											disabled={isResolving}
										>
											<Ban size={14} />
											<span>
												{linkActive
													? __("Disable link")
													: __("Mark resolved")}
											</span>
										</Button>
										<Button
											size="sm"
											variant="outline"
											onClick={() =>
												setPending({
													report,
													action: "dismiss",
												})
											}
											disabled={isResolving}
										>
											<X size={14} />
											<span>{__("Dismiss")}</span>
										</Button>
									</div>
								) : null}
							</li>
						);
					})}
				</ul>
			)}

			<ConfirmDialog
				open={null !== pending}
				title={
					"disable" === pending?.action
						? __("Disable this link?")
						: __("Dismiss this report?")
				}
				description={
					"disable" === pending?.action
						? __(
								"Visitors will no longer be redirected. The owner can see that the link is inactive."
							)
						: __(
								"The report will be closed without changing the link."
							)
				}
				confirmText={
					"disable" === pending?.action
						? __("Disable link")
						: __("Dismiss")
				}
				confirmVariant={
					"disable" === pending?.action ? "danger" : "primary"
				}
				onConfirm={confirm}
				onClose={() => setPending(null)}
				loading={isResolving}
			/>
		</div>
	);
}

export default ReportsPage;
