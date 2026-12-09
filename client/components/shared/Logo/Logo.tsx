import { Link } from "react-router";
import { PEAKURL_SITE_NAME } from "@/constants";
import { cn } from "@/shared/formatting";
import type { LogoProps } from "../types";
import { BrandMark } from "./BrandMark";

/** Link.org.vn mark followed by the site name as a text wordmark. */
export function Logo({
	size = "md",
	tone = "light",
	showName = true,
	className,
	to,
	href,
}: LogoProps) {
	const classes = cn("logo", `logo-${size}`, `logo-${tone}`, className);
	const label = showName ? undefined : PEAKURL_SITE_NAME;
	const artwork = (
		<>
			<BrandMark size={72} className="logo-mark" />
			{showName && (
				<span className="logo-name">
					<span className="logo-wordmark-text">
						{PEAKURL_SITE_NAME}
					</span>
				</span>
			)}
		</>
	);

	if (href) {
		const external = /^https?:\/\//.test(href);
		return (
			<a
				href={href}
				className={classes}
				aria-label={label}
				target={external ? "_blank" : undefined}
				rel={external ? "noopener noreferrer" : undefined}
			>
				{artwork}
			</a>
		);
	}
	if (to) {
		return (
			<Link to={to} className={classes} aria-label={label}>
				{artwork}
			</Link>
		);
	}
	return (
		<div
			className={classes}
			role={showName ? undefined : "img"}
			aria-label={label}
		>
			{artwork}
		</div>
	);
}
