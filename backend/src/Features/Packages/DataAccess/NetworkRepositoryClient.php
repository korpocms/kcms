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
use Kcms\Features\Packages\Domain\Model\UpdateRejected;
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
    private const string INVALID_URL = 'The target must be an absolute http or https URL without credentials.';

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

    public function download(string $url, string $target, int $maxBytes): void
    {
        $size = $this->http->download($url, $target, $maxBytes);
        if ($size instanceof DownloadFailure) {
            // Transitional (ADR 037): Packages is migrated in a later slice.
            throw new UpdateRejected(self::downloadReason($size, $url, $target, $maxBytes));
        }
    }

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

    private static function downloadReason(DownloadFailure $failure, string $url, string $target, int $maxBytes): string
    {
        $origin = self::origin($url);

        return match (true) {
            $failure instanceof DownloadError => match ($failure) {
                DownloadError::InvalidUrl => self::refused(self::INVALID_URL),
                DownloadError::NotHttps => self::refused(sprintf('Only HTTPS is allowed, not %s.', self::scheme($url))),
                DownloadError::OwnOrigin => self::refused('The target is this instance itself (ADR 024).'),
                DownloadError::NonPublicAddress => self::refused(sprintf('The host %s resolves to a non-public address (ADR 024).', self::host($url))),
                DownloadError::CrossOriginRedirect => self::refused(sprintf('%s redirected to another origin.', $origin)),
                DownloadError::InvalidRedirect => self::refused(sprintf('%s redirected to an invalid target.', $origin)),
                DownloadError::HostNotResolved => self::failed(sprintf('The host %s does not resolve.', self::host($url))),
                DownloadError::TooManyRedirects => self::failed(sprintf('%s redirected more than %d times.', $origin, HttpClient::MAX_REDIRECTS)),
                DownloadError::ConnectionFailed => self::failed(sprintf('%s: The connection could not be opened.', $origin)),
                DownloadError::TlsFailed => self::failed(sprintf('%s: The TLS handshake or the certificate check failed.', $origin)),
                DownloadError::TimedOut => self::failed(sprintf('%s: The request timed out.', $origin)),
                DownloadError::TransferFailed => self::failed(sprintf('%s: The transfer broke off.', $origin)),
                DownloadError::TooLarge => self::failed(sprintf('The response of %s is larger than %d bytes.', $origin, $maxBytes)),
                DownloadError::FileNotOpened => self::failed(sprintf('Cannot write the download to %s.', $target)),
            },
            $failure instanceof DownloadUnexpectedStatus => self::failed(sprintf('%s answered with status %d.', $origin, $failure->status)),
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
