<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Packages\Domain\Internal;

use Kcms\Features\Packages\Domain\Internal\CheckErrorText;
use Kcms\Features\Packages\Domain\Internal\IndexExpired;
use Kcms\Features\Packages\Domain\Internal\IndexFieldsRejected;
use Kcms\Features\Packages\Domain\Internal\IndexKeyVersionRollback;
use Kcms\Features\Packages\Domain\Internal\IndexPackageDefect;
use Kcms\Features\Packages\Domain\Internal\IndexPackageRejected;
use Kcms\Features\Packages\Domain\Internal\IndexRejected;
use Kcms\Features\Packages\Domain\Internal\IndexRepositoryMismatch;
use Kcms\Features\Packages\Domain\Internal\IndexSequenceRollback;
use Kcms\Features\Packages\Domain\Internal\VerifyIndexFailure;
use Kcms\Features\Packages\Domain\Ports\FetchError;
use Kcms\Features\Packages\Domain\Ports\FetchFailure;
use Kcms\Features\Packages\Domain\Ports\FetchTooManyRedirects;
use Kcms\Features\Packages\Domain\Ports\FetchUnexpectedStatus;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * The texts stored as the last error of a source, which administrators
 * read.
 *
 * @internal
 *
 * @coversNothing
 */
final class CheckErrorTextTest extends TestCase
{
    #[DataProvider('rejectedIndexes')]
    public function testDescribesARejectedIndex(VerifyIndexFailure $failure, string $text): void
    {
        self::assertSame($text, CheckErrorText::ofIndex($failure));
    }

    /**
     * @return iterable<string, array{VerifyIndexFailure, string}>
     */
    public static function rejectedIndexes(): iterable
    {
        yield 'root key' => [IndexRejected::InvalidTrustedRootKey, 'The trusted root key is not a Base64 Ed25519 public key.'];

        yield 'envelope size' => [IndexRejected::EnvelopeTooLarge, 'The envelope is larger than 4096 bytes.'];

        yield 'envelope fields' => [IndexRejected::InvalidEnvelopeFields, 'The envelope must have exactly the fields format, certificate, signature.'];

        yield 'certified key' => [IndexRejected::InvalidCertifiedKey, 'The certified public key must be canonical Base64 of 32 bytes.'];

        yield 'index signature encoding' => [IndexRejected::InvalidIndexSignatureEncoding, 'The index signature must be canonical Base64 of 64 bytes.'];

        yield 'index format' => [IndexRejected::UnsupportedIndexFormat, 'The index format must be 1.'];

        yield 'key version rollback' => [new IndexKeyVersionRollback(2, 3), 'Key version 2 is lower than the accepted key version 3.'];

        yield 'sequence rollback' => [new IndexSequenceRollback(1, 2), 'Sequence 1 is lower than the accepted sequence 2.'];

        yield 'repository' => [new IndexRepositoryMismatch('other', 'kcms-official'), 'The index belongs to repository "other", not "kcms-official".'];

        yield 'expired' => [new IndexExpired(new \DateTimeImmutable('2027-01-04T00:00:00Z')), 'The index expired at 2027-01-04T00:00:00Z.'];

        yield 'missing index fields' => [new IndexFieldsRejected(null, ['sequence', 'packages'], ['mirror']), 'The index is missing: sequence, packages.'];

        yield 'unknown package fields' => [new IndexFieldsRejected(2, [], ['signature']), 'The package 2 has unknown fields: signature.'];

        yield 'package id' => [new IndexPackageRejected(IndexPackageDefect::InvalidId, 4), 'Package 4 has an invalid id.'];

        yield 'package type' => [new IndexPackageRejected(IndexPackageDefect::UnknownType, 0, 'example'), 'Package example has an unknown type.'];

        yield 'package location' => [new IndexPackageRejected(IndexPackageDefect::UnsafeLocation, 0, 'example', '1.0.0'), 'Package example 1.0.0 must have a relative location without ".." segments.'];

        yield 'package listed twice' => [new IndexPackageRejected(IndexPackageDefect::DuplicateVersion, 1, 'kcms-core', '1.2.0+build'), 'Package kcms-core 1.2.0+build is listed twice.'];

        yield 'package requires' => [new IndexPackageRejected(IndexPackageDefect::RequiresNotObject, 0, 'example', '1.0.0'), 'Package example must have a "requires" object.'];
    }

    #[DataProvider('failedFetches')]
    public function testDescribesAFailedFetch(FetchFailure $failure, string $text): void
    {
        self::assertSame($text, CheckErrorText::ofFetch($failure, 'https://Packages.example:8443/kcms/index.json', 4096));
    }

    /**
     * @return iterable<string, array{FetchFailure, string}>
     */
    public static function failedFetches(): iterable
    {
        yield 'not HTTPS' => [FetchError::NotHttps, 'Request refused: Only HTTPS is allowed, not https.'];

        yield 'non-public address' => [FetchError::NonPublicAddress, 'Request refused: The host packages.example resolves to a non-public address (ADR 024).'];

        yield 'timeout' => [FetchError::TimedOut, 'Request failed: https://packages.example:8443: The request timed out.'];

        yield 'too large' => [FetchError::TooLarge, 'Request failed: The response of https://packages.example:8443 is larger than 4096 bytes.'];

        yield 'redirects' => [new FetchTooManyRedirects(3), 'Request failed: https://packages.example:8443 redirected more than 3 times.'];

        yield 'status' => [new FetchUnexpectedStatus(404), 'Request failed: https://packages.example:8443 answered with status 404.'];
    }
}
