<?php

declare(strict_types=1);

namespace Kcms\Core\Network\PublicApi;

use Kcms\Core\Configuration\PublicApi\AllowedPrivateHostsFailure;
use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Core\Configuration\PublicApi\InstanceOriginsFailure;
use Kcms\Core\Network\Internal\CheckTargetFailure;
use Kcms\Core\Network\Internal\CurlTransport;
use Kcms\Core\Network\Internal\LoopbackGuard;
use Kcms\Core\Network\Internal\ParseTargetUrlFailure;
use Kcms\Core\Network\Internal\ResolveTargetUrlFailure;
use Kcms\Core\Network\Internal\SendFailure;
use Kcms\Core\Network\Internal\TargetPolicy;
use Kcms\Core\Network\Internal\TargetUrl;

/**
 * The only way server-side code sends HTTP requests (ADR 024). Every
 * request is a GET with a size limit and a timeout, verifies TLS, carries
 * the instance's loop marker, and is refused if its target is the
 * instance itself or a non-public address. Redirects are followed only
 * within the same origin, each target checked again.
 */
final readonly class HttpClient
{
    public const int MAX_REDIRECTS = 3;

    private LoopbackGuard $guard;

    private CurlTransport $transport;

    /**
     * @param list<string>                        $ownOrigins          the instance's own origins, such as "https://verein.example"
     * @param list<string>                        $allowedPrivateHosts host names, optionally with ":port", that may resolve to private addresses
     * @param string                              $loopMarker          the instance's marker, see LoopMarker
     * @param null|\Closure(string): list<string> $resolve             the IP addresses of a host name; DNS if null
     */
    public function __construct(
        array $ownOrigins,
        array $allowedPrivateHosts,
        private string $loopMarker,
        ?\Closure $resolve = null,
    ) {
        $this->guard = new LoopbackGuard(new TargetPolicy($ownOrigins, $allowedPrivateHosts), $resolve);
        $this->transport = new CurlTransport();
    }

    /**
     * The client of this installation: its own origins and marker, and the
     * private hosts of config/network.php, which only development and the
     * update lab set.
     */
    #[\NoDiscard]
    public static function forInstallation(InstallationConfiguration $configuration): ForInstallationFailure|self
    {
        $origins = $configuration->instanceOrigins();
        if ($origins instanceof InstanceOriginsFailure) {
            return match ($origins) {
                InstanceOriginsFailure::FileUnreadable => ForInstallationFailure::InstanceFileUnreadable,
                InstanceOriginsFailure::FileMalformed => ForInstallationFailure::InstanceFileMalformed,
                InstanceOriginsFailure::EntryInvalid => ForInstallationFailure::InstanceOriginsInvalid,
            };
        }
        $privateHosts = $configuration->allowedPrivateHosts();
        if ($privateHosts instanceof AllowedPrivateHostsFailure) {
            return match ($privateHosts) {
                AllowedPrivateHostsFailure::FileUnreadable => ForInstallationFailure::NetworkFileUnreadable,
                AllowedPrivateHostsFailure::FileMalformed => ForInstallationFailure::NetworkFileMalformed,
                AllowedPrivateHostsFailure::EntryInvalid => ForInstallationFailure::AllowedPrivateHostsInvalid,
            };
        }

        return new self($origins, $privateHosts, LoopMarker::forDataDirectory($configuration->paths->dataDirectory));
    }

    /**
     * The body of a 200 response.
     */
    #[\NoDiscard]
    public function get(string $url, int $maxBytes, int $timeoutSeconds = 30): GetFailure|string
    {
        return $this->request($url, null, $maxBytes, $timeoutSeconds);
    }

    /**
     * Writes the body of a 200 response to the file and returns its size.
     * On failure the file is removed.
     */
    #[\NoDiscard]
    public function download(string $url, string $file, int $maxBytes, int $timeoutSeconds = 300): DownloadFailure|int
    {
        $sink = @fopen($file, 'wb');
        if (false === $sink) {
            return DownloadError::FileNotOpened;
        }

        $completed = false;

        try {
            $body = $this->request($url, $sink, $maxBytes, $timeoutSeconds);
            $completed = !$body instanceof GetFailure;
        } finally {
            fclose($sink);
            if (!$completed) {
                @unlink($file);
            }
        }

        return $body instanceof GetFailure ? self::downloadFailure($body) : (int) filesize($file);
    }

    /**
     * Serves get(); download() maps its failure with downloadFailure().
     *
     * @param null|resource $sink
     */
    #[\NoDiscard]
    private function request(string $url, mixed $sink, int $maxBytes, int $timeoutSeconds): GetFailure|string
    {
        $target = TargetUrl::parse($url);
        if ($target instanceof ParseTargetUrlFailure) {
            return GetError::InvalidUrl;
        }
        $origin = $target->origin();
        for ($redirects = 0;; ++$redirects) {
            $addresses = $this->guard->check($target);
            if ($addresses instanceof CheckTargetFailure) {
                return match ($addresses) {
                    CheckTargetFailure::NotHttps => GetError::NotHttps,
                    CheckTargetFailure::OwnOrigin => GetError::OwnOrigin,
                    CheckTargetFailure::HostNotResolved => GetError::HostNotResolved,
                    CheckTargetFailure::NonPublicAddress => GetError::NonPublicAddress,
                };
            }
            if (null !== $sink) {
                ftruncate($sink, 0);
                rewind($sink);
            }
            $response = $this->transport->send($target, $addresses, [LoopMarker::HEADER => $this->loopMarker], $sink, $maxBytes, $timeoutSeconds);
            if ($response instanceof SendFailure) {
                return match ($response) {
                    SendFailure::TooLarge => GetError::TooLarge,
                    SendFailure::ConnectionFailed => GetError::ConnectionFailed,
                    SendFailure::TlsFailed => GetError::TlsFailed,
                    SendFailure::TimedOut => GetError::TimedOut,
                    SendFailure::TransferFailed => GetError::TransferFailed,
                };
            }
            if (200 === $response['status']) {
                return $response['body'];
            }
            if (!in_array($response['status'], [301, 302, 303, 307, 308], true) || null === $response['location']) {
                return new GetUnexpectedStatus($response['status']);
            }
            if ($redirects >= self::MAX_REDIRECTS) {
                return GetError::TooManyRedirects;
            }
            $target = $target->resolve($response['location']);
            if ($target instanceof ResolveTargetUrlFailure) {
                return GetError::InvalidRedirect;
            }
            if ($target->origin() !== $origin) {
                return GetError::CrossOriginRedirect;
            }
        }
    }

    #[\NoDiscard]
    private static function downloadFailure(GetFailure $failure): DownloadFailure
    {
        return match (true) {
            $failure instanceof GetError => match ($failure) {
                GetError::InvalidUrl => DownloadError::InvalidUrl,
                GetError::NotHttps => DownloadError::NotHttps,
                GetError::OwnOrigin => DownloadError::OwnOrigin,
                GetError::NonPublicAddress => DownloadError::NonPublicAddress,
                GetError::CrossOriginRedirect => DownloadError::CrossOriginRedirect,
                GetError::InvalidRedirect => DownloadError::InvalidRedirect,
                GetError::HostNotResolved => DownloadError::HostNotResolved,
                GetError::TooManyRedirects => DownloadError::TooManyRedirects,
                GetError::ConnectionFailed => DownloadError::ConnectionFailed,
                GetError::TlsFailed => DownloadError::TlsFailed,
                GetError::TimedOut => DownloadError::TimedOut,
                GetError::TransferFailed => DownloadError::TransferFailed,
                GetError::TooLarge => DownloadError::TooLarge,
            },
            $failure instanceof GetUnexpectedStatus => new DownloadUnexpectedStatus($failure->status),
        };
    }
}
