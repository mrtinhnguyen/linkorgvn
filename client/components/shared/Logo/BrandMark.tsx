export interface BrandMarkProps {
	size?: number;
	className?: string;
}

/**
 * Link.org.vn mark: two chain links on a blue tile with the gold ".vn" dot.
 * Source of truth: client/assets/brand/linkorgvn-mark.svg.
 */
export function BrandMark({ size = 36, className }: BrandMarkProps) {
	return (
		<svg
			xmlns="http://www.w3.org/2000/svg"
			width={size}
			height={size}
			viewBox="0 0 64 64"
			fill="none"
			className={className}
			data-brand-mark=""
			aria-hidden="true"
			focusable="false"
		>
			<rect width="64" height="64" rx="15" fill="#0B4FA0" />
			<g
				transform="rotate(-45 32 32)"
				fill="none"
				stroke="#FFFFFF"
				strokeWidth="5.5"
			>
				<rect x="9" y="24.5" width="27" height="15" rx="7.5" />
				<rect x="28" y="24.5" width="27" height="15" rx="7.5" />
			</g>
			<circle cx="49.5" cy="49.5" r="5" fill="#FFC20E" />
		</svg>
	);
}
