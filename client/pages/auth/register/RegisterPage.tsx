import { useRef, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router";
import {
	AlertCircle,
	ArrowLeft,
	ArrowRight,
	AtSign,
	Lock,
	Mail,
	User,
	UserPlus,
} from "lucide-react";

import { getPeakURLData } from "@/data";
import { isDocumentRtl } from "@/i18n/direction";
import { AuthLayout } from "@/pages/layout";
import {
	Button,
	CaptchaWidget,
	type CaptchaWidgetRef,
	Input,
} from "@/components";
import { useRegisterMutation } from "@/state/slices/api";
import { __ } from "@/i18n";
import { getErrorMessage } from "@/shared/errors";

import { useFormSubmission } from "../useFormSubmission";

const MIN_PASSWORD_LENGTH = 8;

/** Public sign-up form, available when the server enables registration. */
function RegisterPage() {
	const isRtl = isDocumentRtl();
	const ForwardArrow = isRtl ? ArrowLeft : ArrowRight;
	const navigate = useNavigate();
	const [fullName, setFullName] = useState("");
	const [email, setEmail] = useState("");
	const [username, setUsername] = useState("");
	const [password, setPassword] = useState("");
	const [website, setWebsite] = useState("");
	const [acceptTerms, setAcceptTerms] = useState(false);
	const [formError, setFormError] = useState("");
	const captchaRef = useRef<CaptchaWidgetRef>(null);
	const [register] = useRegisterMutation();

	const { handleSubmit, isSubmitting } = useFormSubmission(async () => {
		setFormError("");

		if (!email.trim() || !username.trim() || !password) {
			setFormError(__("Email, username and password are required."));
			return;
		}

		if (password.length < MIN_PASSWORD_LENGTH) {
			setFormError(__("Password must be at least 8 characters."));
			return;
		}

		if (!acceptTerms) {
			setFormError(
				__(
					"Please agree to the Terms of Use and Privacy Policy to continue."
				)
			);
			return;
		}

		const nameParts = fullName.trim().split(/\s+/).filter(Boolean);
		const firstName =
			nameParts.length > 0 ? nameParts.slice(0, -1).join(" ") : "";
		const lastName =
			nameParts.length > 0 ? nameParts[nameParts.length - 1] : "";

		try {
			let captchaToken: string | undefined = undefined;
			if (captchaRef.current) {
				captchaToken = await captchaRef.current.getToken();
			}

			await register({
				email: email.trim(),
				username: username.trim(),
				password,
				firstName: firstName || lastName,
				lastName: firstName ? lastName : "",
				website,
				acceptTerms,
				captchaToken,
			}).unwrap();

			navigate("/dashboard/links", { replace: true });
		} catch (error) {
			setFormError(
				getErrorMessage(
					error,
					__("We could not create your account. Please try again.")
				)
			);
		}
	});

	if (!getPeakURLData().allowRegistration) {
		return <Navigate replace to="/login" />;
	}

	return (
		<AuthLayout
			illustration="account-recovery"
			badgeIcon={UserPlus}
			badgeLabel={__("Create account")}
			showcaseTitle={__("Short links you can trust")}
			showcaseCopy={__(
				"Create memorable short links and QR codes, then see every click in real time."
			)}
			noteTitle={__("Your links stay private")}
			noteCopy={__(
				"Only you can see the links you create and their statistics."
			)}
			cardTitle={__("Create your account")}
			cardCopy={__("It takes less than a minute to get started.")}
		>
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
			<form className="auth-page-form" onSubmit={handleSubmit} noValidate>
				<Input
					label={__("Full name")}
					type="text"
					icon={User}
					value={fullName}
					name="name"
					onChange={(event) => setFullName(event.target.value)}
					placeholder={__("Nguyen Van A")}
					autoComplete="name"
					disabled={isSubmitting}
				/>
				<Input
					label={__("Email")}
					type="email"
					icon={Mail}
					valueDirection="ltr"
					value={email}
					name="email"
					onChange={(event) => setEmail(event.target.value)}
					placeholder={__("you@example.com")}
					autoComplete="email"
					autoCapitalize="none"
					spellCheck={false}
					required
					disabled={isSubmitting}
				/>
				<Input
					label={__("Username")}
					type="text"
					icon={AtSign}
					valueDirection="ltr"
					value={username}
					name="username"
					onChange={(event) => setUsername(event.target.value)}
					placeholder={__("e.g. nguyenvana")}
					autoComplete="username"
					autoCapitalize="none"
					spellCheck={false}
					required
					disabled={isSubmitting}
				/>
				<Input
					label={__("Password")}
					type="password"
					icon={Lock}
					valueDirection="ltr"
					value={password}
					name="password"
					onChange={(event) => setPassword(event.target.value)}
					placeholder={__("At least 8 characters")}
					autoComplete="new-password"
					required
					disabled={isSubmitting}
				/>
				{/* Honeypot: hidden from people, filled in by bots. */}
				<div className="register-page-honeypot" aria-hidden="true">
					<label>
						Website
						<input
							type="text"
							name="website"
							tabIndex={-1}
							autoComplete="off"
							value={website}
							onChange={(event) => setWebsite(event.target.value)}
						/>
					</label>
				</div>
				<label className="register-page-consent">
					<input
						type="checkbox"
						name="acceptTerms"
						className="login-page-remember-me-checkbox"
						checked={acceptTerms}
						onChange={(event) =>
							setAcceptTerms(event.target.checked)
						}
						disabled={isSubmitting}
						required
					/>
					<span>
						{__("I agree to the")}{" "}
						<a href="/dieu-khoan" target="_blank" rel="noopener">
							{__("Terms of Use")}
						</a>{" "}
						{__("and the")}{" "}
						<a
							href="/chinh-sach-quyen-rieng-tu"
							target="_blank"
							rel="noopener"
						>
							{__("Privacy Policy")}
						</a>
						.
					</span>
				</label>
				<CaptchaWidget ref={captchaRef} />
				<Button
					type="submit"
					size="lg"
					loading={isSubmitting}
					icon={ForwardArrow}
					iconPosition="right"
					className="auth-page-submit"
				>
					{isSubmitting
						? __("Creating account…")
						: __("Create account")}
				</Button>
				<p className="register-page-signin">
					{__("Already have an account?")}{" "}
					<Link to="/login" className="login-page-link">
						{__("Sign in")}
					</Link>
				</p>
			</form>
		</AuthLayout>
	);
}

export default RegisterPage;
