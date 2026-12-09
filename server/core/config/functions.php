<?php
/**
 * Global runtime configuration helper functions.
 *
 * @package PeakURL\Core\Config
 * @since 1.2.2
 */

declare(strict_types=1);

use PeakURL\Core\Config\Configuration;

// If this file is called directly, abort.
if (
	! defined( 'ABSPATH' ) &&
	realpath( (string) ( $_SERVER['SCRIPT_FILENAME'] ?? '' ) ) === __FILE__
) {
	exit( 'Direct access forbidden.' );
}

if ( ! function_exists( 'get_peakurl_config' ) ) {
	/**
	 * Get the shared PeakURL configuration for the current request.
	 *
	 * This keeps global helpers from repeating the same config bootstrapping work
	 * each time they need settings, URLs, mail, or i18n services.
	 *
	 * @return array<string, mixed>
	 * @since 1.2.2
	 */
	// phpcs:ignore WordPress.NamingConventions.ValidFunctionName.FunctionNameInvalid -- Intentional internal helper naming.
	function get_peakurl_config(): array {
		return Configuration::get_current();
	}
}

if ( ! function_exists( 'get_peakurl_config_hash' ) ) {
	/**
	 * Build a stable hash from selected runtime config values.
	 *
	 * Shared request helpers use this to decide when a cached service can be
	 * reused without keeping raw secret values in object state.
	 *
	 * @param array<string, mixed> $config Runtime config map.
	 * @param array<int, string>   $keys   Config keys that affect the service.
	 * @param array<string, mixed> $extra  Extra identity values, such as object IDs.
	 * @return string
	 * @since 1.2.2
	 */
	// phpcs:ignore WordPress.NamingConventions.ValidFunctionName.FunctionNameInvalid -- Intentional internal helper naming.
	function get_peakurl_config_hash(
		array $config,
		array $keys,
		array $extra = array()
	): string {
		return Configuration::hash_keys( $config, $keys, $extra );
	}
}

if ( ! function_exists( 'peakurl_registration_enabled' ) ) {
	/**
	 * Whether public self-registration is enabled for this installation.
	 *
	 * @return bool
	 * @since 1.9.3
	 */
	function peakurl_registration_enabled(): bool {
		$config = get_peakurl_config();
		$value  = strtolower( trim( (string) ( $config[ \PeakURL\Core\Config\Constants::ALLOW_REGISTRATION ] ?? '' ) ) );

		/**
		 * Filters whether public self-registration is enabled.
		 *
		 * @since 1.9.3
		 *
		 * @param bool $enabled Value from PEAKURL_ALLOW_REGISTRATION.
		 */
		return (bool) \apply_filters(
			'registration_enabled',
			in_array( $value, array( '1', 'true', 'yes', 'on' ), true ),
		);
	}
}

if ( ! function_exists( 'peakurl_config_int' ) ) {
	/**
	 * Read a non-negative integer runtime setting.
	 *
	 * @param string $key      Configuration key.
	 * @param int    $fallback Value used when the key is missing or invalid.
	 * @return int
	 * @since 1.9.3
	 */
	function peakurl_config_int( string $key, int $fallback = 0 ): int {
		$config = get_peakurl_config();
		$value  = trim( (string) ( $config[ $key ] ?? '' ) );

		/**
		 * Filters a non-negative integer runtime setting.
		 *
		 * @since 1.9.3
		 *
		 * @param int    $value Parsed value (or the fallback).
		 * @param string $key   Configuration key, e.g. PEAKURL_DAILY_LINK_LIMIT.
		 */
		return max( 0, (int) \apply_filters( 'peakurl_config_int', ctype_digit( $value ) ? (int) $value : $fallback, $key ) );
	}
}
