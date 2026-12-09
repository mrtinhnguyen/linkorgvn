<?php
/**
 * Unit tests for the public legal pages (Terms of Use, Privacy Policy).
 *
 * @package PeakURL\Tests\Unit\Services
 */

declare(strict_types=1);

namespace PeakURL\Tests\Unit\Services;

use PHPUnit\Framework\TestCase;
use PeakURL\Core\Config\Constants;

class LegalPagesTest extends TestCase {

	protected function tearDown(): void {
		\remove_all_filters( 'legal_page_values' );
		parent::tearDown();
	}

	public function test_every_legal_route_renders_its_template_without_leftover_tokens(): void {
		foreach ( Constants::LEGAL_PAGES as $path => $template ) {
			$html = \get_legal_page_html( $template, null, null, '/tools/login' );

			$this->assertNotSame( '', $html, $path );
			$this->assertStringNotContainsString( '{{', $html, $path );
			$this->assertStringContainsString( '<html lang="vi"', $html, $path );
			$this->assertStringContainsString( Constants::DEFAULT_CONTACT_EMAIL, $html, $path );
			$this->assertStringContainsString( Constants::DEFAULT_OPERATOR_NAME, $html, $path );
			$this->assertStringContainsString( 'href="/tools/login"', $html, $path );
			$this->assertStringContainsString( 'class="brand-name"', $html, $path );
			$this->assertStringContainsString( '--brand:', $html, $path );
		}
	}

	public function test_operator_details_can_be_filtered_and_are_escaped(): void {
		\add_filter(
			'legal_page_values',
			static fn(): array => array(
				'operator'      => 'Công ty <Ví dụ>',
				'contact_email' => 'phaply@vidu.vn',
			)
		);

		$html = \get_legal_page_html( 'chinh-sach-quyen-rieng-tu.html' );

		$this->assertStringContainsString( 'Công ty &lt;Ví dụ&gt;', $html );
		$this->assertStringContainsString( 'mailto:phaply@vidu.vn', $html );
		$this->assertStringNotContainsString( Constants::DEFAULT_CONTACT_EMAIL, $html );
	}

	public function test_unknown_or_traversal_template_renders_nothing(): void {
		$this->assertSame( '', \get_legal_page_html( 'missing.html' ) );
		$this->assertSame( '', \get_legal_page_html( '../../index.php' ) );
	}

	public function test_report_page_slug_is_reserved(): void {
		$this->assertTrue( ( new \PeakURL\Features\Links\Validator() )->is_reserved_code( 'bao-cao' ) );
	}

	public function test_short_code_is_extracted_from_urls_and_paths(): void {
		$service = ( new \ReflectionClass( \PeakURL\Features\Reports\Service::class ) )->newInstanceWithoutConstructor();

		$this->assertSame( 'abc123', $service->extract_short_code( 'abc123' ) );
		$this->assertSame( 'abc123', $service->extract_short_code( '/abc123' ) );
		$this->assertSame( 'abc-123', $service->extract_short_code( '  abc-123  ' ) );
		$this->assertSame( '', $service->extract_short_code( 'https://evil.example/abc123' ) );
		$this->assertSame( '', $service->extract_short_code( 'not a code!' ) );
		$this->assertSame( '', $service->extract_short_code( '' ) );
	}

	public function test_legal_slugs_are_reserved_short_link_aliases(): void {
		$validator = new \PeakURL\Features\Links\Validator();

		foreach ( array_keys( Constants::LEGAL_PAGES ) as $path ) {
			$this->assertTrue( $validator->is_reserved_code( ltrim( $path, '/' ) ), $path );
		}
	}
}
