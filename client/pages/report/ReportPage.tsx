import { useRef, useState } from "react";
import { useSearchParams } from "react-router";
import {
	AlertCircle,
	CheckCircle2,
	Flag,
	Link2,
	Mail,
	Send,
} from "lucide-react";

import { AuthLayout } from "@/pages/layout";
import {
	Button,
	CaptchaWidget,
	type CaptchaWidgetRef,
	Input,
} from "@/components";
import { __ } from "@/i18n";
import { getErrorMessage } from "@/shared/errors";
import {
	type AbuseReportCategory,
	useSubmitAbuseReportMutation,
} from "@/state/slices/api";

import { useFormSubmission } from "../auth/useFormSubmission";
import { getReportCategories } from "./categories";

const MAX_DETAILS = 2000;

/** Public form for reporting a harmful short link. No account required. */
function ReportPage() {
	const [searchParams] = useSearchParams();
	const [url, setUrl] = useState(searchParams.get("link") ?? "");
	const [category, setCategory] = useState<AbuseReportCategory | "">("");
	const [details, setDetails] = useState("");
	const [email, setEmail] = useState("");
	const [website, setWebsite] = useState("");
	const [formError, setFormError] = useState("");
	const [isSent, setIsSent] = useState(false);
	const captchaRef = useRef<CaptchaWidgetRef>(null);
	const [submitReport] = useSubmitAbuseReportMutation();

	const { handleSubmit, isSubmitting } = useFormSubmission(async () => {
		setFormError("");

		if (!url.trim()) {
			setFormError(__("Enter the short link you want to report."));
			return;
		}

		if (!category) {
			setFormError(__("Choose what is wrong with this link."));
			return;
		}

		try {
			let captchaToken: string | undefined = undefined;
			if (captchaRef.current) {
				captchaToken = await captchaRef.current.getToken();
			}

			await submitReport({
				url: url.trim(),
				category,
				details: details.trim(),
				email: email.trim(),
				website,
				captchaToken,
			}).unwrap();

			setIsSent(true);
		} catch (error) {
			setFormError(
				getErrorMessage(
					error,
					__("We could not send your report. Please try again.")
				)
			);
		}
	});

	return (
		<AuthLayout
			illustration="forbidden"
			badgeIcon={Flag}
			badgeLabel={__("Report a link")}
			showcaseTitle={__("Help keep short links safe")}
			showcaseCopy={__(
				"Tell us about short links used for phishing, scams, malware or other harmful content. You do not need an account."
			)}
			noteTitle={__("What happens next")}
			noteCopy={__(
				"Our team reviews every report and disables links that break the Terms of Use. Your email and IP address are never shown to the link owner."
			)}
			cardTitle={__("Report a harmful link")}
			cardCopy={__("Paste the short link and tell us what is wrong.")}
		>
			{isSent ? (
				<div className="auth-page-status" role="status">
					<div className="auth-page-status-row">
						<CheckCircle2
							size={18}
							className="auth-page-status-icon text-accent"
							aria-hidden="true"
						/>
						<div>
							<p className="auth-page-status-title">
								{__("Thank you. Your report has been sent.")}
							</p>
							<p className="auth-page-status-copy">
								{__(
									"We will review it as soon as possible. If you left an email address, we may contact you for more details."
								)}
							</p>
							<button
								type="button"
								className="auth-page-status-link"
								onClick={() => {
									setIsSent(false);
									setUrl("");
									setCategory("");
									setDetails("");
								}}
							>
								{__("Report another link")}
							</button>
						</div>
					</div>
				</div>
			) : (
				<>
					{formError ? (
						<div className="auth-page-alert" role="alert">
							<AlertCircle
								size={16}
								className="auth-page-alert-icon"
								aria-hidden="true"
							/>
							<p className="auth-page-alert-text">{formError}</p>
						</div>
					) : null}
					<form
						className="auth-page-form"
						onSubmit={handleSubmit}
						noValidate
					>
						<Input
							label={__("Short link")}
							type="text"
							icon={Link2}
							valueDirection="ltr"
							value={url}
							name="url"
							onChange={(event) => setUrl(event.target.value)}
							placeholder="link.org.vn/abc123"
							autoCapitalize="none"
							spellCheck={false}
							required
							disabled={isSubmitting}
						/>
						<label className="report-page-field">
							<span className="report-page-label">
								{__("What is wrong?")}{" "}
								<span aria-hidden="true">*</span>
							</span>
							<select
								className="report-page-select"
								name="category"
								value={category}
								onChange={(event) =>
									setCategory(
										event.target
											.value as AbuseReportCategory
									)
								}
								required
								disabled={isSubmitting}
							>
								<option value="" disabled>
									{__("Choose a reason")}
								</option>
								{getReportCategories().map((item) => (
									<option key={item.value} value={item.value}>
										{item.label}
									</option>
								))}
							</select>
						</label>
						<label className="report-page-field">
							<span className="report-page-label">
								{__("Details (optional)")}
							</span>
							<textarea
								className="report-page-textarea"
								name="details"
								rows={4}
								maxLength={MAX_DETAILS}
								value={details}
								onChange={(event) =>
									setDetails(event.target.value)
								}
								placeholder={__(
									"For example: the page pretends to be a bank login and asks for an OTP code."
								)}
								disabled={isSubmitting}
							/>
						</label>
						<Input
							label={__("Your email (optional)")}
							type="email"
							icon={Mail}
							valueDirection="ltr"
							value={email}
							name="email"
							onChange={(event) => setEmail(event.target.value)}
							placeholder="ban@vidu.vn"
							autoComplete="email"
							autoCapitalize="none"
							spellCheck={false}
							disabled={isSubmitting}
						/>
						<div
							className="register-page-honeypot"
							aria-hidden="true"
						>
							<label>
								Website
								<input
									type="text"
									name="website"
									tabIndex={-1}
									autoComplete="off"
									value={website}
									onChange={(event) =>
										setWebsite(event.target.value)
									}
								/>
							</label>
						</div>
						<CaptchaWidget ref={captchaRef} />
						<Button
							type="submit"
							size="lg"
							loading={isSubmitting}
							icon={Send}
							iconPosition="right"
							className="auth-page-submit"
						>
							{isSubmitting ? __("Sending…") : __("Send report")}
						</Button>
						<p className="register-page-signin">
							<a
								href="/dieu-khoan#noi-dung-cam"
								className="login-page-link"
							>
								{__("What content is not allowed?")}
							</a>
						</p>
					</form>
				</>
			)}
		</AuthLayout>
	);
}

export default ReportPage;
