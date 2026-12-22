<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

use Kcms\Features\Packages\Domain\Ports\ArchiveEntryDefect;
use Kcms\Features\Packages\Domain\Ports\ArchiveEntryOutsideRoleDirectories;
use Kcms\Features\Packages\Domain\Ports\ArchiveEntryRejected;
use Kcms\Features\Packages\Domain\Ports\ArchiveLimit;
use Kcms\Features\Packages\Domain\Ports\ArchiveLimitExceeded;
use Kcms\Features\Packages\Domain\Ports\CompileErrorsFailure;
use Kcms\Features\Packages\Domain\Ports\DigestFailure;
use Kcms\Features\Packages\Domain\Ports\DownloadPackageError;
use Kcms\Features\Packages\Domain\Ports\DownloadPackageFailure;
use Kcms\Features\Packages\Domain\Ports\DownloadPackageTooManyRedirects;
use Kcms\Features\Packages\Domain\Ports\DownloadPackageUnexpectedStatus;
use Kcms\Features\Packages\Domain\Ports\ExtractDirectoryFailed;
use Kcms\Features\Packages\Domain\Ports\ExtractDirectoryProblem;
use Kcms\Features\Packages\Domain\Ports\ExtractPackageError;
use Kcms\Features\Packages\Domain\Ports\ExtractPackageFailure;
use Kcms\Features\Packages\Domain\Ports\FetchError;
use Kcms\Features\Packages\Domain\Ports\FetchFailure;
use Kcms\Features\Packages\Domain\Ports\FetchTooManyRedirects;
use Kcms\Features\Packages\Domain\Ports\FetchUnexpectedStatus;
use Kcms\Features\Packages\Domain\Ports\MigrateCoreFailure;
use Kcms\Features\Packages\Domain\Ports\PauseFailure;
use Kcms\Features\Packages\Domain\Ports\PlaceReleaseFailure;
use Kcms\Features\Packages\Domain\Ports\PlaceReleaseProblem;
use Kcms\Features\Packages\Domain\Ports\ReadManifestFailure;
use Kcms\Features\Packages\Domain\Ports\ReleaseFileFailed;
use Kcms\Features\Packages\Domain\Ports\ReleaseFileProblem;
use Kcms\Features\Packages\Domain\Ports\RestoreBackupFailure;
use Kcms\Features\Packages\Domain\Ports\SwitchReleaseError;
use Kcms\Features\Packages\Domain\Ports\SwitchReleaseFailure;
use Kcms\Features\Packages\Domain\Ports\TakeBackupFailure;
use Kcms\Features\Packages\Domain\Ports\UnpauseFailure;
use Kcms\Features\Packages\Domain\Ports\WorkDirectoryFailure;

/**
 * The texts stored for the administrators: the last error of a source,
 * which an update check records, and the last error of an update, which
 * the update run records when a step fails. They explain the failure and
 * never contain key material or other secrets.
 */
final class ErrorText
{
    /** The manifest at the root of every package (ADR 014). */
    private const string MANIFEST = 'kcms-package.json';

    private function __construct() {}

    public static function ofFetch(FetchFailure $failure, string $url, int $maxBytes): string
    {
        $origin = self::origin($url);

        return match (true) {
            $failure instanceof FetchError => match ($failure) {
                FetchError::InvalidUrl => self::refused('The target must be an absolute http or https URL without credentials.'),
                FetchError::NotHttps => self::refused(sprintf('Only HTTPS is allowed, not %s.', self::scheme($url))),
                FetchError::OwnOrigin => self::refused('The target is this instance itself (ADR 024).'),
                FetchError::NonPublicAddress => self::refused(sprintf('The host %s resolves to a non-public address (ADR 024).', self::host($url))),
                FetchError::CrossOriginRedirect => self::refused(sprintf('%s redirected to another origin.', $origin)),
                FetchError::InvalidRedirect => self::refused(sprintf('%s redirected to an invalid target.', $origin)),
                FetchError::HostNotResolved => self::failed(sprintf('The host %s does not resolve.', self::host($url))),
                FetchError::ConnectionFailed => self::failed(sprintf('%s: The connection could not be opened.', $origin)),
                FetchError::TlsFailed => self::failed(sprintf('%s: The TLS handshake or the certificate check failed.', $origin)),
                FetchError::TimedOut => self::failed(sprintf('%s: The request timed out.', $origin)),
                FetchError::TransferFailed => self::failed(sprintf('%s: The transfer broke off.', $origin)),
                FetchError::TooLarge => self::failed(sprintf('The response of %s is larger than %d bytes.', $origin, $maxBytes)),
            },
            $failure instanceof FetchTooManyRedirects => self::failed(sprintf('%s redirected more than %d times.', $origin, $failure->maxRedirects)),
            $failure instanceof FetchUnexpectedStatus => self::failed(sprintf('%s answered with status %d.', $origin, $failure->status)),
        };
    }

    public static function ofDownload(DownloadPackageFailure $failure, string $url, int $maxBytes, string $target): string
    {
        $origin = self::origin($url);

        return match (true) {
            $failure instanceof DownloadPackageError => match ($failure) {
                DownloadPackageError::InvalidUrl => self::refused('The target must be an absolute http or https URL without credentials.'),
                DownloadPackageError::NotHttps => self::refused(sprintf('Only HTTPS is allowed, not %s.', self::scheme($url))),
                DownloadPackageError::OwnOrigin => self::refused('The target is this instance itself (ADR 024).'),
                DownloadPackageError::NonPublicAddress => self::refused(sprintf('The host %s resolves to a non-public address (ADR 024).', self::host($url))),
                DownloadPackageError::CrossOriginRedirect => self::refused(sprintf('%s redirected to another origin.', $origin)),
                DownloadPackageError::InvalidRedirect => self::refused(sprintf('%s redirected to an invalid target.', $origin)),
                DownloadPackageError::HostNotResolved => self::failed(sprintf('The host %s does not resolve.', self::host($url))),
                DownloadPackageError::ConnectionFailed => self::failed(sprintf('%s: The connection could not be opened.', $origin)),
                DownloadPackageError::TlsFailed => self::failed(sprintf('%s: The TLS handshake or the certificate check failed.', $origin)),
                DownloadPackageError::TimedOut => self::failed(sprintf('%s: The request timed out.', $origin)),
                DownloadPackageError::TransferFailed => self::failed(sprintf('%s: The transfer broke off.', $origin)),
                DownloadPackageError::TooLarge => self::failed(sprintf('The response of %s is larger than %d bytes.', $origin, $maxBytes)),
                DownloadPackageError::FileNotOpened => self::failed(sprintf('Cannot write the download to %s.', $target)),
            },
            $failure instanceof DownloadPackageTooManyRedirects => self::failed(sprintf('%s redirected more than %d times.', $origin, $failure->maxRedirects)),
            $failure instanceof DownloadPackageUnexpectedStatus => self::failed(sprintf('%s answered with status %d.', $origin, $failure->status)),
        };
    }

    public static function ofWorkDirectory(WorkDirectoryFailure $failure): string
    {
        return sprintf('Cannot create the directory %s.', $failure->directory);
    }

    public static function ofDigest(DigestFailure $failure): string
    {
        return match ($failure) {
            DigestFailure::FileUnreadable => 'The downloaded archive cannot be read.',
        };
    }

    public static function ofExtract(ExtractPackageFailure $failure): string
    {
        return match (true) {
            $failure instanceof ExtractPackageError => match ($failure) {
                ExtractPackageError::NotZip => 'The archive is not a valid ZIP file.',
                ExtractPackageError::ManifestMissing => 'The archive has no '.self::MANIFEST.' at its root; packages have no top-level folder.',
            },
            $failure instanceof ArchiveLimitExceeded => match ($failure->limit) {
                ArchiveLimit::Entries => sprintf('The archive has more than %d entries.', $failure->max),
                ArchiveLimit::ExtractedBytes => sprintf('The archive extracts to more than %d bytes.', $failure->max),
            },
            $failure instanceof ArchiveEntryRejected => match ($failure->defect) {
                ArchiveEntryDefect::Unreadable => sprintf('The archive entry %d cannot be read.', $failure->index),
                ArchiveEntryDefect::UnsafePath => sprintf('The archive entry %d has an unsafe path.', $failure->index),
                ArchiveEntryDefect::SymbolicLink => sprintf('The archive entry %s is a symbolic link.', $failure->name),
                ArchiveEntryDefect::NotExtracted => sprintf('The archive entry %d cannot be extracted.', $failure->index),
                ArchiveEntryDefect::NotWritten => sprintf('The archive entry %s cannot be extracted; the disk may be full.', $failure->name),
            },
            $failure instanceof ArchiveEntryOutsideRoleDirectories => sprintf('The archive entry %s is outside the role directories %s.', $failure->name, implode(', ', $failure->roleDirectories)),
            $failure instanceof ExtractDirectoryFailed => match ($failure->problem) {
                ExtractDirectoryProblem::NotCleared => sprintf('Cannot clear the directory %s.', $failure->directory),
                ExtractDirectoryProblem::NotCreated => sprintf('Cannot create the directory %s.', $failure->directory),
            },
        };
    }

    public static function ofManifest(ReadManifestFailure $failure): string
    {
        return match ($failure) {
            ReadManifestFailure::Unreadable => 'The package has no readable manifest at its root.',
            ReadManifestFailure::NotJson => 'The manifest is not valid JSON.',
            ReadManifestFailure::NotObject => 'The manifest must be a JSON object.',
        };
    }

    public static function ofManifestCheck(CheckManifestFailure $failure): string
    {
        return match (true) {
            $failure instanceof ManifestMismatch => match ($failure) {
                ManifestMismatch::UnsupportedFormat => sprintf('The manifest format must be %d.', ManifestMatch::FORMAT),
                ManifestMismatch::RequirementsDiffer => 'The manifest requirements do not match the index entry.',
                ManifestMismatch::InvalidProvides => 'A manifest may provide contracts only as "provides.contracts".',
                ManifestMismatch::ContractsDiffer => 'The provided contracts of the manifest do not match the index entry.',
            },
            $failure instanceof ManifestFieldMismatch => sprintf('The manifest field "%s" does not match the index entry.', $failure->field),
        };
    }

    public static function ofCompile(CompileErrorsFailure $failure, string $directory): string
    {
        return match ($failure) {
            CompileErrorsFailure::FilesUnreadable => sprintf('The PHP files of %s cannot be listed.', $directory),
        };
    }

    public static function ofPlace(PlaceReleaseFailure $failure): string
    {
        return match ($failure->problem) {
            PlaceReleaseProblem::ActiveVersion => 'The version to install is the active one.',
            PlaceReleaseProblem::NotCleared => sprintf('Cannot clear the directory %s.', $failure->directory),
            PlaceReleaseProblem::DirectoryNotCreated => sprintf('Cannot create the directory %s.', $failure->directory),
            PlaceReleaseProblem::NotMoved => sprintf('Cannot move the staged package to %s.', $failure->directory),
        };
    }

    public static function ofPause(PauseFailure $failure): string
    {
        return sprintf('Cannot write the update pause file: %s.', $failure->name);
    }

    public static function ofUnpause(UnpauseFailure $failure): string
    {
        return match ($failure) {
            UnpauseFailure::FileNotDeleted => 'Cannot delete the update pause file.',
        };
    }

    public static function ofTakeBackup(TakeBackupFailure $failure, string $file): string
    {
        return match ($failure) {
            TakeBackupFailure::TablesNotListed => 'Cannot list the tables: DatabaseFailed.',
            default => sprintf('Cannot take the snapshot %s: %s.', $file, $failure->name),
        };
    }

    public static function ofRestoreBackup(RestoreBackupFailure $failure, string $file): string
    {
        return match ($failure) {
            RestoreBackupFailure::TablesNotListed => 'Cannot list the tables: DatabaseFailed.',
            default => sprintf('Cannot restore the snapshot %s: %s.', $file, $failure->name),
        };
    }

    public static function ofMigrations(MigrateCoreFailure $failure): string
    {
        return sprintf('The core migrations failed: %s.', $failure->name);
    }

    public static function ofSwitch(SwitchReleaseFailure $failure): string
    {
        return match (true) {
            $failure instanceof SwitchReleaseError => match ($failure) {
                SwitchReleaseError::DevelopmentRelease => 'The development release is never replaced by an update.',
                SwitchReleaseError::RandomnessUnavailable => 'The system provides no random bytes for a temporary file name.',
                SwitchReleaseError::PathsFileDirectoryNotCreated => 'Cannot write the paths file: DirectoryNotCreated.',
                SwitchReleaseError::PathsFileRandomnessUnavailable => 'Cannot write the paths file: RandomnessUnavailable.',
                SwitchReleaseError::PathsFileTemporaryFileNotWritten => 'Cannot write the paths file: TemporaryFileNotWritten.',
                SwitchReleaseError::PathsFileNotReplaced => 'Cannot write the paths file: FileNotReplaced.',
            },
            $failure instanceof ReleaseFileFailed => match ($failure->problem) {
                ReleaseFileProblem::InvalidCodeDirectory => sprintf('The code directory must be an absolute path without "..": "%s".', $failure->subject),
                ReleaseFileProblem::InvalidDataDirectory => sprintf('The data directory must be an absolute path without "..": "%s".', $failure->subject),
                ReleaseFileProblem::InvalidReleaseId => sprintf('Invalid release ID "%s".', $failure->subject),
                ReleaseFileProblem::NotReleaseDirectory => sprintf('%s is not a release directory.', $failure->subject),
                ReleaseFileProblem::PublicFilesUnreadable => sprintf('The files of %s cannot be listed.', $failure->subject),
                ReleaseFileProblem::DirectoryNotCreated => sprintf('Cannot create the directory %s.', $failure->subject),
                ReleaseFileProblem::FileNotReplaced => sprintf('Cannot replace %s; the disk may be full.', $failure->subject),
            },
        };
    }

    public static function ofIndex(VerifyIndexFailure $failure): string
    {
        return match (true) {
            $failure instanceof IndexRejected => self::ofRejected($failure),
            $failure instanceof IndexFieldsRejected => self::ofFields($failure),
            $failure instanceof IndexPackageRejected => self::ofPackage($failure),
            $failure instanceof IndexKeyVersionRollback => sprintf('Key version %d is lower than the accepted key version %d.', $failure->keyVersion, $failure->acceptedKeyVersion),
            $failure instanceof IndexSequenceRollback => sprintf('Sequence %d is lower than the accepted sequence %d.', $failure->sequence, $failure->acceptedSequence),
            $failure instanceof IndexRepositoryMismatch => sprintf('The index belongs to repository "%s", not "%s".', $failure->repository, $failure->expectedRepository),
            $failure instanceof IndexExpired => sprintf('The index expired at %s.', $failure->expires->format('Y-m-d\TH:i:s\Z')),
        };
    }

    private static function ofRejected(IndexRejected $failure): string
    {
        return match ($failure) {
            IndexRejected::InvalidTrustedRootKey => 'The trusted root key is not a Base64 Ed25519 public key.',
            IndexRejected::EnvelopeTooLarge => sprintf('The envelope is larger than %d bytes.', SignedIndexVerifier::MAX_ENVELOPE_BYTES),
            IndexRejected::EnvelopeNotJson => 'The envelope is not valid JSON.',
            IndexRejected::EnvelopeNotObject => 'The envelope must be a JSON object.',
            IndexRejected::UnsupportedEnvelopeFormat => sprintf('The envelope format must be %d.', SignedIndexVerifier::ENVELOPE_FORMAT),
            IndexRejected::InvalidEnvelopeFields => 'The envelope must have exactly the fields format, certificate, signature.',
            IndexRejected::CertificateNotObject => 'The certificate must be a JSON object.',
            IndexRejected::InvalidCertificateFields => 'The certificate must have exactly the fields keyVersion, publicKey, signature.',
            IndexRejected::InvalidKeyVersion => 'The key version must be a positive integer.',
            IndexRejected::InvalidCertifiedKey => sprintf('The certified public key must be canonical Base64 of %d bytes.', SODIUM_CRYPTO_SIGN_PUBLICKEYBYTES),
            IndexRejected::InvalidCertificateSignatureEncoding => sprintf('The certificate signature must be canonical Base64 of %d bytes.', SODIUM_CRYPTO_SIGN_BYTES),
            IndexRejected::InvalidIndexSignatureEncoding => sprintf('The index signature must be canonical Base64 of %d bytes.', SODIUM_CRYPTO_SIGN_BYTES),
            IndexRejected::InvalidCertificate => 'The signing key certificate is not signed by the trusted root key.',
            IndexRejected::InvalidSignature => 'The index is not signed by the certified signing key.',
            IndexRejected::IndexNotJson => 'The index is not valid JSON.',
            IndexRejected::IndexNotObject => 'The index must be a JSON object.',
            IndexRejected::UnsupportedIndexFormat => sprintf('The index format must be %d.', IndexDocumentParser::FORMAT),
            IndexRejected::InvalidRepository => 'The repository must be a non-empty string.',
            IndexRejected::InvalidSequence => 'The sequence must be a positive integer.',
            IndexRejected::PackagesNotList => 'The packages must be a list.',
            IndexRejected::InvalidExpiry => 'The expiry must be an RFC 3339 UTC time such as 2027-01-04T00:00:00Z.',
        };
    }

    private static function ofFields(IndexFieldsRejected $failure): string
    {
        $label = null === $failure->package ? 'index' : 'package '.$failure->package;

        return [] !== $failure->missing
            ? sprintf('The %s is missing: %s.', $label, implode(', ', $failure->missing))
            : sprintf('The %s has unknown fields: %s.', $label, implode(', ', $failure->unknown));
    }

    private static function ofPackage(IndexPackageRejected $failure): string
    {
        // The id and version are known for every defect found after their checks.
        $id = $failure->id ?? (string) $failure->position;
        $release = $id.' '.($failure->version ?? '');

        return match ($failure->defect) {
            IndexPackageDefect::NotObject => sprintf('Package %d must be a JSON object.', $failure->position),
            IndexPackageDefect::InvalidId => sprintf('Package %d has an invalid id.', $failure->position),
            IndexPackageDefect::UnknownType => sprintf('Package %s has an unknown type.', $id),
            IndexPackageDefect::InvalidVersion => sprintf('Package %s has a version that is not SemVer 2.0.', $id),
            IndexPackageDefect::UnsafeLocation => sprintf('Package %s must have a relative location without ".." segments.', $release),
            IndexPackageDefect::InvalidSize => sprintf('Package %s must have a positive integer size.', $release),
            IndexPackageDefect::InvalidDigest => sprintf('Package %s must have a lowercase hexadecimal SHA-256 digest.', $release),
            IndexPackageDefect::InvalidProvides => sprintf('Package %s must have a "provides" object with only a "contracts" list.', $id),
            IndexPackageDefect::InvalidProvidedContract => sprintf('Package %s lists a provided contract that is not SemVer 2.0.', $id),
            IndexPackageDefect::DuplicateProvidedContract => sprintf('Package %s lists a provided contract twice.', $id),
            IndexPackageDefect::ContractsNotFromCore => sprintf('Package %s is not core and cannot provide contracts.', $id),
            IndexPackageDefect::RequiresNotObject => sprintf('Package %s must have a "requires" object.', $id),
            IndexPackageDefect::InvalidRequirement => sprintf('Package %s must map requirement names to constraint strings.', $id),
            IndexPackageDefect::DuplicateVersion => sprintf('Package %s is listed twice.', $release),
        };
    }

    /**
     * The target was not allowed: not HTTPS, the instance itself, a
     * non-public address, or a redirect to another origin (ADR 024).
     */
    private static function refused(string $reason): string
    {
        return 'Request refused: '.$reason;
    }

    /**
     * The request was sent but failed: DNS, connection, TLS, timeout, an
     * error status, or a body larger than allowed.
     */
    private static function failed(string $reason): string
    {
        return 'Request failed: '.$reason;
    }

    private static function scheme(string $url): string
    {
        return strtolower((string) parse_url($url, PHP_URL_SCHEME));
    }

    private static function host(string $url): string
    {
        return strtolower((string) parse_url($url, PHP_URL_HOST));
    }

    private static function origin(string $url): string
    {
        $port = parse_url($url, PHP_URL_PORT);

        return self::scheme($url).'://'.self::host($url).(is_int($port) ? ':'.$port : '');
    }
}
