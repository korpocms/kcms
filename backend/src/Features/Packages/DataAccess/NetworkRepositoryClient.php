<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\DataAccess;

use Kcms\Core\Network\PublicApi\DownloadError;
use Kcms\Core\Network\PublicApi\DownloadFailure;
use Kcms\Core\Network\PublicApi\DownloadUnexpectedStatus;
use Kcms\Core\Network\PublicApi\GetError;
use Kcms\Core\Network\PublicApi\GetFailure;
use Kcms\Core\Network\PublicApi\GetUnexpectedStatus;
use Kcms\Core\Network\PublicApi\HttpClient;
use Kcms\Features\Packages\Domain\Ports\DownloadPackageError;
use Kcms\Features\Packages\Domain\Ports\DownloadPackageFailure;
use Kcms\Features\Packages\Domain\Ports\DownloadPackageTooManyRedirects;
use Kcms\Features\Packages\Domain\Ports\DownloadPackageUnexpectedStatus;
use Kcms\Features\Packages\Domain\Ports\FetchError;
use Kcms\Features\Packages\Domain\Ports\FetchFailure;
use Kcms\Features\Packages\Domain\Ports\FetchTooManyRedirects;
use Kcms\Features\Packages\Domain\Ports\FetchUnexpectedStatus;
use Kcms\Features\Packages\Domain\Ports\RepositoryClient;

/**
 * Reads repositories through the guarded client of the core networking
 * module (ADR 024).
 */
final readonly class NetworkRepositoryClient implements RepositoryClient
{
    public function __construct(private HttpClient $http) {}

    #[\NoDiscard]
    public function fetch(string $url, int $maxBytes): FetchFailure|string
    {
        $body = $this->http->get($url, $maxBytes);
        if ($body instanceof GetFailure) {
            return self::fetchFailure($body);
        }

        return $body;
    }

    #[\NoDiscard]
    public function download(string $url, string $target, int $maxBytes): ?DownloadPackageFailure
    {
        $size = $this->http->download($url, $target, $maxBytes);
        if (!$size instanceof DownloadFailure) {
            return null;
        }

        return match (true) {
            $size instanceof DownloadError => match ($size) {
                DownloadError::InvalidUrl => DownloadPackageError::InvalidUrl,
                DownloadError::NotHttps => DownloadPackageError::NotHttps,
                DownloadError::OwnOrigin => DownloadPackageError::OwnOrigin,
                DownloadError::NonPublicAddress => DownloadPackageError::NonPublicAddress,
                DownloadError::CrossOriginRedirect => DownloadPackageError::CrossOriginRedirect,
                DownloadError::InvalidRedirect => DownloadPackageError::InvalidRedirect,
                DownloadError::HostNotResolved => DownloadPackageError::HostNotResolved,
                DownloadError::TooManyRedirects => new DownloadPackageTooManyRedirects(HttpClient::MAX_REDIRECTS),
                DownloadError::ConnectionFailed => DownloadPackageError::ConnectionFailed,
                DownloadError::TlsFailed => DownloadPackageError::TlsFailed,
                DownloadError::TimedOut => DownloadPackageError::TimedOut,
                DownloadError::TransferFailed => DownloadPackageError::TransferFailed,
                DownloadError::TooLarge => DownloadPackageError::TooLarge,
                DownloadError::FileNotOpened => DownloadPackageError::FileNotOpened,
            },
            $size instanceof DownloadUnexpectedStatus => new DownloadPackageUnexpectedStatus($size->status),
        };
    }

    #[\NoDiscard]
    private static function fetchFailure(GetFailure $failure): FetchFailure
    {
        return match (true) {
            $failure instanceof GetError => match ($failure) {
                GetError::InvalidUrl => FetchError::InvalidUrl,
                GetError::NotHttps => FetchError::NotHttps,
                GetError::OwnOrigin => FetchError::OwnOrigin,
                GetError::NonPublicAddress => FetchError::NonPublicAddress,
                GetError::CrossOriginRedirect => FetchError::CrossOriginRedirect,
                GetError::InvalidRedirect => FetchError::InvalidRedirect,
                GetError::HostNotResolved => FetchError::HostNotResolved,
                GetError::TooManyRedirects => new FetchTooManyRedirects(HttpClient::MAX_REDIRECTS),
                GetError::ConnectionFailed => FetchError::ConnectionFailed,
                GetError::TlsFailed => FetchError::TlsFailed,
                GetError::TimedOut => FetchError::TimedOut,
                GetError::TransferFailed => FetchError::TransferFailed,
                GetError::TooLarge => FetchError::TooLarge,
            },
            $failure instanceof GetUnexpectedStatus => new FetchUnexpectedStatus($failure->status),
        };
    }
}
