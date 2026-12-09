<?php
/**
 * Abuse reports for short links.
 *
 * @package PeakURL\Features\Reports
 * @since 1.9.3
 */

declare(strict_types=1);

namespace PeakURL\Features\Reports;

use PeakURL\Core\Auth\Authorization;
use PeakURL\Core\Errors\ApiException;
use PeakURL\Features\Auth\Service as AuthService;
use PeakURL\Features\Links\Service as LinksService;
use PeakURL\Http\Request;
use PeakURL\Services\Captcha;
use PeakURL\Services\Database\PeakURL_DB;
use PeakURL\Utils\Date;
use PeakURL\Utils\Str;

// If this file is called directly, abort.
if ( ! defined( 'ABSPATH' ) ) {
	exit( 'Direct access forbidden.' );
}

/**
 * Service — accept public abuse reports and let administrators act on them.
 *
 * Reports live in the audit log as `abuse_report` rows. The reported link id is
 * kept in the metadata only (link_id stays NULL) so the link owner never sees
 * the reporter's email or IP address in their activity feed.
 *
 * @since 1.9.3
 */
class Service {

	/** Audit log type used for reports. */
	public const string TYPE = 'abuse_report';

	/** Accepted report categories. */
	public const array CATEGORIES = array( 'phishing', 'malware', 'scam', 'illegal', 'spam', 'other' );

	/** Report states. */
	public const array STATUSES = array( 'open', 'resolved', 'dismissed' );

	/** Maximum reports accepted from one IP address per hour. */
	private const int REPORTS_PER_IP_HOUR = 5;

	/** Maximum length of the free-text details. */
	private const int MAX_DETAILS_LENGTH = 2000;

	private PeakURL_DB $db;
	private AuthService $auth_service;
	private Authorization $authorization;
	private LinksService $links_service;
	private Captcha $captcha;

	/**
	 * Create the reports service.
	 *
	 * @param PeakURL_DB    $db            Database wrapper.
	 * @param AuthService   $auth_service  Authentication service.
	 * @param Authorization $authorization Authorization helper.
	 * @param LinksService  $links_service Links service (used to disable links).
	 * @param Captcha       $captcha       CAPTCHA service.
	 */
	public function __construct(
		PeakURL_DB $db,
		AuthService $auth_service,
		Authorization $authorization,
		LinksService $links_service,
		Captcha $captcha
	) {
		$this->db            = $db;
		$this->auth_service  = $auth_service;
		$this->authorization = $authorization;
		$this->links_service = $links_service;
		$this->captcha       = $captcha;
	}

	/**
	 * Accept a public report about a short link.
	 *
	 * @param Request $request Incoming public request.
	 * @return array<string, mixed> Receipt with the report id.
	 *
	 * @throws ApiException On invalid input (422), CAPTCHA failure (403) or flooding (429).
	 */
	public function submit( Request $request ): array {
		if ( '' !== trim( (string) $request->get_body_param( 'website', '' ) ) ) {
			throw new ApiException( __( 'We could not send your report. Please try again.', 'peakurl' ), 422 );
		}

		$this->verify_captcha( $request );

		$ip_address = trim( $request->get_ip_address() );
		if ( '' !== $ip_address && $this->count_recent_reports_from_ip( $ip_address ) >= self::REPORTS_PER_IP_HOUR ) {
			throw new ApiException( __( 'You have sent several reports recently. Please try again later.', 'peakurl' ), 429 );
		}

		$code = $this->extract_short_code( (string) $request->get_body_param( 'url', '' ) );
		if ( '' === $code ) {
			throw new ApiException( __( 'Enter the short link you want to report.', 'peakurl' ), 422 );
		}

		$link = $this->find_link_by_code( $code );
		if ( null === $link ) {
			throw new ApiException( __( 'We could not find that short link on this site.', 'peakurl' ), 422 );
		}

		$category = (string) $request->get_body_param( 'category', '' );
		if ( ! in_array( $category, self::CATEGORIES, true ) ) {
			throw new ApiException( __( 'Choose what is wrong with this link.', 'peakurl' ), 422 );
		}

		$details = trim( (string) $request->get_body_param( 'details', '' ) );
		$details = mb_substr( $details, 0, self::MAX_DETAILS_LENGTH );

		$email = trim( (string) $request->get_body_param( 'email', '' ) );
		if ( '' !== $email && false === filter_var( $email, FILTER_VALIDATE_EMAIL ) ) {
			throw new ApiException( __( 'Enter a valid email address or leave it empty.', 'peakurl' ), 422 );
		}

		$id       = Str::uuid();
		$metadata = array(
			'status'         => 'open',
			'category'       => $category,
			'details'        => $details,
			'reporterEmail'  => $email,
			'ip'             => $ip_address,
			'userAgent'      => mb_substr( (string) $request->get_header( 'User-Agent', '' ), 0, 255 ),
			'linkId'         => (string) $link['id'],
			'shortCode'      => (string) ( '' !== (string) ( $link['alias'] ?? '' ) ? $link['alias'] : $link['short_code'] ),
			'destinationUrl' => (string) ( $link['destination_url'] ?? '' ),
		);

		$this->db->insert(
			'audit_logs',
			array(
				'id'         => $id,
				'user_id'    => null,
				'type'       => self::TYPE,
				'message'    => sprintf( 'Abuse report (%s) for /%s', $category, $metadata['shortCode'] ),
				'link_id'    => null,
				'metadata'   => (string) json_encode( $metadata, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE ),
				'created_at' => Date::now(),
			),
		);

		$this->notify_admins( $metadata );

		/**
		 * Fires after a public abuse report has been stored.
		 *
		 * @since 1.9.3
		 *
		 * @param string               $id       Report id.
		 * @param array<string, mixed> $metadata Report details.
		 */
		\do_action( 'abuse_report_created', $id, $metadata );

		return array(
			'id'       => $id,
			'received' => true,
		);
	}

	/**
	 * List reports for administrators.
	 *
	 * @param Request              $request Authenticated request.
	 * @param array<string, mixed> $query   Filters: status (open|resolved|dismissed|all), page.
	 * @return array<string, mixed> Items and meta.
	 */
	public function list_reports( Request $request, array $query ): array {
		$this->require_admin( $request );

		$status = (string) ( $query['status'] ?? 'open' );
		$page   = max( 1, (int) ( $query['page'] ?? 1 ) );
		$limit  = 25;
		$rows   = $this->db->get_results(
			'SELECT id, metadata, created_at FROM audit_logs WHERE type = :type ORDER BY created_at DESC',
			array( 'type' => self::TYPE ),
		);

		$items = array();
		$open  = 0;
		foreach ( $rows as $row ) {
			$report = $this->format_row( $row );
			if ( 'open' === $report['status'] ) {
				++$open;
			}
			if ( 'all' === $status || $report['status'] === $status ) {
				$items[] = $report;
			}
		}

		$total = count( $items );
		$items = array_slice( $items, ( $page - 1 ) * $limit, $limit );
		$this->attach_links( $items );

		return array(
			'items' => $items,
			'meta'  => array(
				'page'       => $page,
				'limit'      => $limit,
				'totalItems' => $total,
				'totalPages' => max( 1, (int) ceil( $total / $limit ) ),
				'openCount'  => $open,
			),
		);
	}

	/**
	 * Resolve a report: disable the link, or dismiss the report.
	 *
	 * @param Request $request Authenticated admin request.
	 * @param string  $id      Report id.
	 * @param string  $action  "disable" or "dismiss".
	 * @return array<string, mixed> Updated report.
	 *
	 * @throws ApiException When the report is missing or the action is unknown.
	 */
	public function resolve( Request $request, string $id, string $action ): array {
		$user = $this->require_admin( $request );

		if ( ! in_array( $action, array( 'disable', 'dismiss' ), true ) ) {
			throw new ApiException( __( 'Unknown report action.', 'peakurl' ), 422 );
		}

		$row = $this->db->get_row(
			'SELECT id, metadata, created_at FROM audit_logs WHERE id = :id AND type = :type LIMIT 1',
			array(
				'id'   => $id,
				'type' => self::TYPE,
			),
		);

		if ( ! $row ) {
			throw new ApiException( __( 'That report does not exist.', 'peakurl' ), 404 );
		}

		$metadata = $this->decode_metadata( (string) ( $row['metadata'] ?? '' ) );
		$link_id  = (string) ( $metadata['linkId'] ?? '' );

		if ( 'disable' === $action && '' !== $link_id ) {
			$link = $this->db->get_row( 'SELECT status FROM urls WHERE id = :id LIMIT 1', array( 'id' => $link_id ) );
			if ( $link && 'active' === (string) $link['status'] ) {
				// Goes through the normal update path so caches, hooks and webhooks stay in sync.
				$this->links_service->update_url( $request, $link_id, array( 'status' => 'inactive' ) );
			}
		}

		$metadata['status']     = 'disable' === $action ? 'resolved' : 'dismissed';
		$metadata['resolution'] = 'disable' === $action ? 'link_disabled' : 'dismissed';
		$metadata['resolvedAt'] = Date::now();
		$metadata['resolvedBy'] = (string) ( $user['username'] ?? '' );

		$this->db->query(
			'UPDATE audit_logs SET metadata = :metadata WHERE id = :id AND type = :type',
			array(
				'metadata' => (string) json_encode( $metadata, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE ),
				'id'       => $id,
				'type'     => self::TYPE,
			),
		);

		$report = $this->format_row(
			array(
				'id'         => $id,
				'metadata'   => json_encode( $metadata ),
				'created_at' => $row['created_at'],
			)
		);
		$items  = array( $report );
		$this->attach_links( $items );

		return $items[0];
	}

	/**
	 * Pull the short code out of a full short URL or a bare code.
	 *
	 * @param string $input Raw user input.
	 * @return string Short code, or empty when invalid.
	 */
	public function extract_short_code( string $input ): string {
		$input = trim( $input );
		if ( '' === $input ) {
			return '';
		}

		if ( 1 === preg_match( '~^[a-z][a-z0-9+.-]*://~i', $input ) || str_contains( $input, '/' ) ) {
			$candidate = preg_match( '~^[a-z][a-z0-9+.-]*://~i', $input ) ? $input : 'https://' . ltrim( $input, '/' );
			$parts     = parse_url( $candidate );
			$path      = is_array( $parts ) ? (string) ( $parts['path'] ?? '' ) : '';

			// A bare "/code" (no host) parses with the code as host; accept that too.
			if ( '' === trim( $path, '/' ) && is_array( $parts ) && ! str_contains( (string) ( $parts['host'] ?? '' ), '.' ) ) {
				$path = '/' . (string) ( $parts['host'] ?? '' );
			}

			$site_host = strtolower( (string) parse_url( (string) \get_site_url(), PHP_URL_HOST ) );
			$host      = strtolower( (string) ( $parts['host'] ?? '' ) );
			if ( str_contains( $host, '.' ) && '' !== $site_host && $host !== $site_host && 'www.' . $site_host !== $host ) {
				return '';
			}

			$input = (string) strtok( trim( $path, '/' ), '/' );
		}

		$input = rawurldecode( $input );

		return 1 === preg_match( '/^[A-Za-z0-9_-]{1,100}$/', $input ) ? $input : '';
	}

	/**
	 * Count reports filed from an IP address in the last hour.
	 *
	 * @param string $ip_address Client IP.
	 * @return int
	 */
	private function count_recent_reports_from_ip( string $ip_address ): int {
		$needle = '%' . $this->db->esc_like( '"ip":' . json_encode( $ip_address, JSON_UNESCAPED_SLASHES ) ) . '%';

		return (int) $this->db->get_var(
			'SELECT COUNT(*) FROM audit_logs WHERE type = :type AND created_at >= :since AND metadata LIKE :needle',
			array(
				'type'   => self::TYPE,
				'since'  => gmdate( 'Y-m-d H:i:s', time() - 3600 ),
				'needle' => $needle,
			),
		);
	}

	/**
	 * Find a non-trashed link by alias or generated short code.
	 *
	 * @param string $code Short code or alias.
	 * @return array<string, mixed>|null
	 */
	private function find_link_by_code( string $code ): ?array {
		$row = $this->db->get_row(
			"SELECT id, short_code, alias, destination_url, status FROM urls
			WHERE (short_code = :short_code OR alias = :alias) AND status != 'trashed'
			LIMIT 1",
			array(
				'short_code' => $code,
				'alias'      => $code,
			),
		);

		return is_array( $row ) ? $row : null;
	}

	/**
	 * Require an administrator account.
	 *
	 * @param Request $request Incoming request.
	 * @return array<string, mixed> Current user.
	 *
	 * @throws ApiException When the caller is not an administrator.
	 */
	private function require_admin( Request $request ): array {
		$user = $this->auth_service->get_current_user( $request );

		if ( ! $this->authorization->is_admin( $user ) ) {
			throw new ApiException( __( 'You do not have permission to manage reports.', 'peakurl' ), 403 );
		}

		return $user;
	}

	/**
	 * Verify the configured CAPTCHA, if any.
	 *
	 * @param Request $request Incoming request.
	 * @return void
	 *
	 * @throws ApiException When verification fails.
	 */
	private function verify_captcha( Request $request ): void {
		if ( null === $this->captcha->get_challenge() ) {
			return;
		}

		$token = trim( (string) $request->get_body_param( 'captchaToken', '' ) );
		if ( '' === $token || ! $this->captcha->verify_token( $token, $request->get_ip_address() ) ) {
			throw new ApiException( __( 'CAPTCHA verification failed. Please try again.', 'peakurl' ), 403 );
		}
	}

	/**
	 * Email administrators about a new report (best effort).
	 *
	 * @param array<string, mixed> $metadata Report details.
	 * @return void
	 */
	private function notify_admins( array $metadata ): void {
		if ( ! function_exists( 'PeakURL_Mail' ) || ! function_exists( 'get_settings_api' ) ) {
			return;
		}

		// Only send when SMTP is set up; the PHP mail() fallback has no sendmail in the container.
		try {
			$driver = (string) ( \get_settings_api( \get_peakurl_config() )->get_option( 'mail_driver' ) ?? '' );
		} catch ( \Throwable $exception ) {
			$driver = '';
		}

		if ( 'smtp' !== $driver ) {
			return;
		}

		$emails = $this->db->get_results( "SELECT email FROM users WHERE role = 'admin'", array() );
		$site   = rtrim( (string) \get_site_url(), '/' );
		$body   = sprintf(
			/* translators: 1: short URL, 2: destination, 3: category, 4: details, 5: dashboard URL */
			__( "A short link was reported.\n\nLink: %1\$s\nDestination: %2\$s\nCategory: %3\$s\nDetails: %4\$s\n\nReview it: %5\$s", 'peakurl' ),
			$site . '/' . $metadata['shortCode'],
			$metadata['destinationUrl'],
			$metadata['category'],
			'' !== $metadata['details'] ? $metadata['details'] : '-',
			$site . '/dashboard/tools/reports',
		);

		foreach ( $emails as $row ) {
			$email = trim( (string) ( $row['email'] ?? '' ) );
			if ( '' === $email ) {
				continue;
			}

			try {
				\PeakURL_Mail( $email, __( 'New abuse report', 'peakurl' ), $body );
			} catch ( \Throwable $exception ) {
				// Mail is optional: the report is already stored for review.
				unset( $exception );
			}
		}
	}

	/**
	 * Decode report metadata.
	 *
	 * @param string $json Stored JSON.
	 * @return array<string, mixed>
	 */
	private function decode_metadata( string $json ): array {
		$data = json_decode( $json, true );

		return is_array( $data ) ? $data : array();
	}

	/**
	 * Convert a stored row into the API shape.
	 *
	 * @param array<string, mixed> $row Audit log row.
	 * @return array<string, mixed>
	 */
	private function format_row( array $row ): array {
		$meta   = $this->decode_metadata( (string) ( $row['metadata'] ?? '' ) );
		$status = (string) ( $meta['status'] ?? 'open' );

		return array(
			'id'             => (string) $row['id'],
			'createdAt'      => Date::to_iso( (string) $row['created_at'] ),
			'status'         => in_array( $status, self::STATUSES, true ) ? $status : 'open',
			'category'       => (string) ( $meta['category'] ?? 'other' ),
			'details'        => (string) ( $meta['details'] ?? '' ),
			'reporterEmail'  => (string) ( $meta['reporterEmail'] ?? '' ),
			'ip'             => (string) ( $meta['ip'] ?? '' ),
			'shortCode'      => (string) ( $meta['shortCode'] ?? '' ),
			'destinationUrl' => (string) ( $meta['destinationUrl'] ?? '' ),
			'linkId'         => (string) ( $meta['linkId'] ?? '' ),
			'resolution'     => (string) ( $meta['resolution'] ?? '' ),
			'resolvedAt'     => ! empty( $meta['resolvedAt'] ) ? Date::to_iso( (string) $meta['resolvedAt'] ) : null,
			'resolvedBy'     => (string) ( $meta['resolvedBy'] ?? '' ),
			'link'           => null,
		);
	}

	/**
	 * Attach the reported link's current state to each report.
	 *
	 * @param array<int, array<string, mixed>> $items Reports (modified in place).
	 * @return void
	 */
	private function attach_links( array &$items ): void {
		foreach ( $items as &$item ) {
			if ( '' === $item['linkId'] ) {
				continue;
			}

			$link = $this->db->get_row(
				'SELECT u.id, u.short_code, u.alias, u.destination_url, u.status, owner.username AS owner_username
				FROM urls u LEFT JOIN users owner ON owner.id = u.user_id
				WHERE u.id = :id LIMIT 1',
				array( 'id' => $item['linkId'] ),
			);

			if ( is_array( $link ) ) {
				$item['link'] = array(
					'id'             => (string) $link['id'],
					'shortCode'      => (string) ( '' !== (string) ( $link['alias'] ?? '' ) ? $link['alias'] : $link['short_code'] ),
					'destinationUrl' => (string) ( $link['destination_url'] ?? '' ),
					'status'         => (string) ( $link['status'] ?? '' ),
					'ownerUsername'  => (string) ( $link['owner_username'] ?? '' ),
				);
			}
		}
		unset( $item );
	}
}
