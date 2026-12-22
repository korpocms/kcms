<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Packages\Domain\Internal;

use Kcms\Features\Packages\Domain\Internal\ErrorText;
use Kcms\Features\Packages\Domain\Internal\IndexExpired;
use Kcms\Features\Packages\Domain\Internal\IndexFieldsRejected;
use Kcms\Features\Packages\Domain\Internal\IndexKeyVersionRollback;
use Kcms\Features\Packages\Domain\Internal\IndexPackageDefect;
use Kcms\Features\Packages\Domain\Internal\IndexPackageRejected;
use Kcms\Features\Packages\Domain\Internal\IndexRejected;
use Kcms\Features\Packages\Domain\Internal\IndexRepositoryMismatch;
use Kcms\Features\Packages\Domain\Internal\IndexSequenceRollback;
use Kcms\Features\Packages\Domain\Internal\ManifestFieldMismatch;
use Kcms\Features\Packages\Domain\Internal\ManifestMismatch;
use Kcms\Features\Packages\Domain\Internal\VerifyIndexFailure;
use Kcms\Features\Packages\Domain\Ports\ArchiveEntryDefect;
use Kcms\Features\Packages\Domain\Ports\ArchiveEntryOutsideRoleDirectories;
use Kcms\Features\Packages\Domain\Ports\ArchiveEntryRejected;
use Kcms\Features\Packages\Domain\Ports\ArchiveLimit;
use Kcms\Features\Packages\Domain\Ports\ArchiveLimitExceeded;
use Kcms\Features\Packages\Domain\Ports\DownloadPackageError;
use Kcms\Features\Packages\Domain\Ports\DownloadPackageFailure;
use Kcms\Features\Packages\Domain\Ports\DownloadPackageTooManyRedirects;
use Kcms\Features\Packages\Domain\Ports\DownloadPackageUnexpectedStatus;
use Kcms\Features\Packages\Domain\Ports\ExtractDirectoryFailed;
use Kcms\Features\Packages\Domain\Ports\ExtractDirectoryProblem;
use Kcms\Features\Packages\Domain\Ports\ExtractPackageFailure;
use Kcms\Features\Packages\Domain\Ports\FetchError;
use Kcms\Features\Packages\Domain\Ports\FetchFailure;
use Kcms\Features\Packages\Domain\Ports\FetchTooManyRedirects;
use Kcms\Features\Packages\Domain\Ports\FetchUnexpectedStatus;
use Kcms\Features\Packages\Domain\Ports\PlaceReleaseFailure;
use Kcms\Features\Packages\Domain\Ports\PlaceReleaseProblem;
use Kcms\Features\Packages\Domain\Ports\ReleaseFileFailed;
use Kcms\Features\Packages\Domain\Ports\ReleaseFileProblem;
use Kcms\Features\Packages\Domain\Ports\RestoreBackupFailure;
use Kcms\Features\Packages\Domain\Ports\SwitchReleaseError;
use Kcms\Features\Packages\Domain\Ports\SwitchReleaseFailure;
use Kcms\Features\Packages\Domain\Ports\TakeBackupFailure;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * The texts stored as the last error of a source or an update, which
 * administrators read.
 *
 * @internal
 *
 * @coversNothing
 */
final class ErrorTextTest extends TestCase
{
    #[DataProvider('rejectedIndexes')]
    public function testDescribesARejectedIndex(VerifyIndexFailure $failure, string $text): void
    {
        self::assertSame($text, ErrorText::ofIndex($failure));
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
        self::assertSame($text, ErrorText::ofFetch($failure, 'https://Packages.example:8443/kcms/index.json', 4096));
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

    #[DataProvider('failedDownloads')]
    public function testDescribesAFailedDownload(DownloadPackageFailure $failure, string $text): void
    {
        self::assertSame($text, ErrorText::ofDownload($failure, 'https://packages.example/kcms/core.zip', 4096, '/data/tmp/updates/u1/package.zip'));
    }

    /**
     * @return iterable<string, array{DownloadPackageFailure, string}>
     */
    public static function failedDownloads(): iterable
    {
        yield 'own origin' => [DownloadPackageError::OwnOrigin, 'Request refused: The target is this instance itself (ADR 024).'];

        yield 'file not opened' => [DownloadPackageError::FileNotOpened, 'Request failed: Cannot write the download to /data/tmp/updates/u1/package.zip.'];

        yield 'redirects' => [new DownloadPackageTooManyRedirects(5), 'Request failed: https://packages.example redirected more than 5 times.'];

        yield 'status' => [new DownloadPackageUnexpectedStatus(503), 'Request failed: https://packages.example answered with status 503.'];
    }

    #[DataProvider('failedExtractions')]
    public function testDescribesAFailedExtraction(ExtractPackageFailure $failure, string $text): void
    {
        self::assertSame($text, ErrorText::ofExtract($failure));
    }

    /**
     * @return iterable<string, array{ExtractPackageFailure, string}>
     */
    public static function failedExtractions(): iterable
    {
        yield 'too many entries' => [new ArchiveLimitExceeded(ArchiveLimit::Entries, 50_000), 'The archive has more than 50000 entries.'];

        yield 'disk full' => [new ArchiveEntryRejected(ArchiveEntryDefect::NotWritten, 3, 'backend/x.php'), 'The archive entry backend/x.php cannot be extracted; the disk may be full.'];

        yield 'outside' => [new ArchiveEntryOutsideRoleDirectories('config/x.php', ['backend', 'public']), 'The archive entry config/x.php is outside the role directories backend, public.'];

        yield 'leftover' => [new ExtractDirectoryFailed(ExtractDirectoryProblem::NotCleared, '/data/stage'), 'Cannot clear the directory /data/stage.'];
    }

    public function testDescribesAManifestThatDiffersFromTheIndexEntry(): void
    {
        self::assertSame('The manifest field "version" does not match the index entry.', ErrorText::ofManifestCheck(new ManifestFieldMismatch('version')));
        self::assertSame('The manifest format must be 1.', ErrorText::ofManifestCheck(ManifestMismatch::UnsupportedFormat));
    }

    #[DataProvider('failedSwitches')]
    public function testDescribesAFailedSwitch(SwitchReleaseFailure $failure, string $text): void
    {
        self::assertSame($text, ErrorText::ofSwitch($failure));
    }

    /**
     * @return iterable<string, array{SwitchReleaseFailure, string}>
     */
    public static function failedSwitches(): iterable
    {
        yield 'development release' => [SwitchReleaseError::DevelopmentRelease, 'The development release is never replaced by an update.'];

        yield 'paths file' => [SwitchReleaseError::PathsFileNotReplaced, 'Cannot write the paths file: FileNotReplaced.'];

        yield 'release ID' => [new ReleaseFileFailed(ReleaseFileProblem::InvalidReleaseId, '1.0/..'), 'Invalid release ID "1.0/..".'];

        yield 'disk full' => [new ReleaseFileFailed(ReleaseFileProblem::FileNotReplaced, '/www/index.php'), 'Cannot replace /www/index.php; the disk may be full.'];
    }

    public function testDescribesAFailedSnapshot(): void
    {
        self::assertSame('Cannot take the snapshot /s.php: FileNotWritten.', ErrorText::ofTakeBackup(TakeBackupFailure::FileNotWritten, '/s.php'));
        self::assertSame('Cannot list the tables: DatabaseFailed.', ErrorText::ofTakeBackup(TakeBackupFailure::TablesNotListed, '/s.php'));
        self::assertSame('Cannot restore the snapshot /s.php: Incomplete.', ErrorText::ofRestoreBackup(RestoreBackupFailure::Incomplete, '/s.php'));
    }

    public function testDescribesAFailedPlacement(): void
    {
        self::assertSame('Cannot move the staged package to /p/releases/1.0.0.', ErrorText::ofPlace(new PlaceReleaseFailure(PlaceReleaseProblem::NotMoved, '/p/releases/1.0.0')));
        self::assertSame('The version to install is the active one.', ErrorText::ofPlace(new PlaceReleaseFailure(PlaceReleaseProblem::ActiveVersion, '/p/releases/1.0.0')));
    }
}
