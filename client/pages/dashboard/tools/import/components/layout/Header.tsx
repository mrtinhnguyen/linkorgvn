import { PageHeader } from "@/components";
import { __ } from "@/i18n";

export default function Header() {
	return (
		<PageHeader
			title={__("Import")}
			description={__(
				"Bulk import short links into PeakURL from CSV, JSON, or XML files, pasted URL lists, or automated API payloads."
			)}
		/>
	);
}
