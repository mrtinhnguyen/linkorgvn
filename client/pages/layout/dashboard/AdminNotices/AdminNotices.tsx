import { useEffect, useRef } from "react";
import { Link } from "react-router";
import { AlertCircle, CheckCircle2, Info, TriangleAlert } from "lucide-react";

import { useGetAdminNoticesQuery } from "@/state/slices/api";
import { isDocumentRtl } from "@/i18n/direction";
import { cn } from "@/shared/formatting";
import { isRelativeUrl, sanitizeUrl } from "@/shared/links";

import type { AdminNoticeItem, NoticeActionProps, NoticeTone } from "../types";

const NOTICE_STYLES = {
	error: {
		containerClassName: "dashboard-notice-error",
		actionClassName: "dashboard-notice-action-error",
		icon: AlertCircle,
	},
	warning: {
		containerClassName: "dashboard-notice-warning",
		actionClassName: "dashboard-notice-action-warning",
		icon: TriangleAlert,
	},
	success: {
		containerClassName: "dashboard-notice-success",
		actionClassName: "dashboard-notice-action-success",
		icon: CheckCircle2,
	},
	info: {
		containerClassName: "dashboard-notice-info",
		actionClassName: "dashboard-notice-action-info",
		icon: Info,
	},
};

/**
 * Upstream release notices are hidden because this fork does not install
 * upstream releases from the dashboard.
 */
const HIDDEN_NOTICE_IDS = new Set(["update_available"]);

function isNoticeTone(value: unknown): value is NoticeTone {
	return (
		value === "error" ||
		value === "warning" ||
		value === "success" ||
		value === "info"
	);
}

function NoticeAction({ action, actionClassName }: NoticeActionProps) {
	const url = sanitizeUrl(action?.url);

	if (!action?.label || !url) {
		return null;
	}

	const actionClasses = cn("dashboard-notice-action", actionClassName);

	if (isRelativeUrl(url)) {
		return (
			<Link to={url} className={actionClasses}>
				{action.label}
			</Link>
		);
	}

	return (
		<a
			href={url}
			className={actionClasses}
			target="_blank"
			rel="noopener noreferrer"
		>
			{action.label}
		</a>
	);
}

export const AdminNotices = () => {
	const isRtl = isDocumentRtl();
	const direction = isRtl ? "rtl" : "ltr";
	const { data } = useGetAdminNoticesQuery(undefined);
	const items = data?.data?.items;
	const notices = (items ?? []).filter(
		(notice: AdminNoticeItem) =>
			!HIDDEN_NOTICE_IDS.has(String(notice?.id ?? ""))
	);

	const noticesRef = useRef<HTMLDivElement | null>(null);

	useEffect(() => {
		const element = noticesRef.current;
		if (!element) {
			document.documentElement.style.setProperty(
				"--admin-notices-height",
				"0px"
			);
			return;
		}

		const updateHeight = () => {
			const rect = element.getBoundingClientRect();
			document.documentElement.style.setProperty(
				"--admin-notices-height",
				`${rect.height}px`
			);
		};

		updateHeight();

		const observer = new ResizeObserver(updateHeight);
		observer.observe(element);

		return () => {
			observer.disconnect();
			document.documentElement.style.setProperty(
				"--admin-notices-height",
				"0px"
			);
		};
	}, [items]);

	if (!notices.length) {
		return null;
	}

	return (
		<>
			<div ref={noticesRef} className="dashboard-notices">
				{notices.map((notice: AdminNoticeItem, index: number) => {
					const toneKey = isNoticeTone(notice?.type)
						? notice.type
						: "info";
					const tone = NOTICE_STYLES[toneKey];
					const Icon = tone.icon;

					const noticeKey = notice?.id ?? `notice-${index}`;

					return (
						<div
							key={noticeKey}
							className={cn(
								"dashboard-notice",
								tone.containerClassName
							)}
						>
							<div
								dir={direction}
								className="dashboard-notice-layout"
							>
								<div className="dashboard-notice-content">
									<div className="dashboard-notice-icon">
										<Icon size={18} />
									</div>
									<div className="dashboard-notice-copy">
										{notice?.title ? (
											<p className="dashboard-notice-title">
												{notice.title}
											</p>
										) : null}
										{notice?.message ? (
											<div
												className="dashboard-notice-message"
												dangerouslySetInnerHTML={{
													__html: notice.message,
												}}
											/>
										) : null}
									</div>
								</div>

								<NoticeAction
									action={notice?.action}
									actionClassName={tone.actionClassName}
								/>
							</div>
						</div>
					);
				})}
			</div>
		</>
	);
};

export default AdminNotices;
