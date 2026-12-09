<?php
/**
 * Abuse report endpoints.
 *
 * @package PeakURL\Features\Reports
 * @since 1.9.3
 */

declare(strict_types=1);

namespace PeakURL\Features\Reports;

use PeakURL\Core\Controller as BaseController;
use PeakURL\Http\Request;

// If this file is called directly, abort.
if ( ! defined( 'ABSPATH' ) ) {
	exit( 'Direct access forbidden.' );
}

/**
 * Controller — public report submission and admin review.
 *
 * @since 1.9.3
 */
class Controller extends BaseController {

	/**
	 * Reports service.
	 *
	 * @var Service
	 */
	private Service $reports_service;

	/**
	 * Create the controller.
	 *
	 * @param Service $reports_service Reports service.
	 */
	public function __construct( Service $reports_service ) {
		$this->reports_service = $reports_service;
	}

	/**
	 * Accept a public report (no account needed).
	 *
	 * @param Request $request Incoming request.
	 * @return array<string, mixed> JSON response.
	 */
	public function create( Request $request ): array {
		return $this->success_response(
			$this->reports_service->submit( $request ),
			__( 'Thank you. Your report has been sent.', 'peakurl' ),
			201,
		);
	}

	/**
	 * List reports (administrators only).
	 *
	 * @param Request $request Incoming request.
	 * @return array<string, mixed> JSON response.
	 */
	public function index( Request $request ): array {
		return $this->success_response(
			$this->reports_service->list_reports(
				$request,
				array(
					'status' => (string) $request->get_query_param( 'status', 'open' ),
					'page'   => (int) $request->get_query_param( 'page', 1 ),
				),
			),
		);
	}

	/**
	 * Disable the reported link or dismiss the report (administrators only).
	 *
	 * @param Request $request Incoming request with body `action`.
	 * @return array<string, mixed> JSON response.
	 */
	public function resolve( Request $request ): array {
		$action = (string) $request->get_body_param( 'action', '' );

		return $this->success_response(
			$this->reports_service->resolve(
				$request,
				(string) $request->get_route_param( 'id', '' ),
				$action,
			),
			'disable' === $action
				? __( 'Link disabled and report resolved.', 'peakurl' )
				: __( 'Report dismissed.', 'peakurl' ),
		);
	}
}
