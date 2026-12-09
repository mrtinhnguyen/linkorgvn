import { __ } from "@/i18n";
import type { AbuseReportCategory } from "@/state/slices/api";

/** Report categories shown in the public form, in display order. */
export function getReportCategories(): Array<{
	value: AbuseReportCategory;
	label: string;
}> {
	return [
		{ value: "phishing", label: __("Phishing or impersonation") },
		{ value: "scam", label: __("Scam or fraud") },
		{ value: "malware", label: __("Malware or harmful download") },
		{ value: "illegal", label: __("Illegal content") },
		{ value: "spam", label: __("Spam") },
		{ value: "other", label: __("Something else") },
	];
}
