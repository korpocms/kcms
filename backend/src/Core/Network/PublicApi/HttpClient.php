<?php

declare(strict_types=1);

namespace Kcms\Core\Network\PublicApi;

use Kcms\Core\Configuration\PublicApi\AllowedPrivateHostsFailure;
use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Core\Configuration\PublicApi\InstanceOriginsFailure;
use Kcms\Core\Network\Internal\CurlTransport;
use Kcms\Core\Network\Internal\LoopbackGuard;
use Kcms\Core\Network\Internal\RequestFailed;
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
    public static function forInstallation(InstallationConfiguration $configuration): self
    {
        $origins = $configuration->instanceOrigins();
        $privateHosts = $configuration->allowedPrivateHosts();
        if ($origins instanceof InstanceOriginsFailure || $privateHosts instanceof AllowedPrivateHostsFailure) {
            // Transitional (ADR 037): Core/Network is migrated in a later slice.
            $failure = $origins instanceof InstanceOriginsFailure ? $origins : $privateHosts;

            throw new \UnexpectedValueException(sprintf('Invalid installation configuration: %s.', $failure->name));
        }

        return new self($origins, $privateHosts, LoopMarker::forDataDirectory($configuration->paths->dataDirectory));
    }

    /**
     * The body of a 200 response.
     *
     * @throws NetworkFailed
     */
    public function get(string $url, int $maxBytes, int $timeoutSeconds = 30): string
    {
        try {
            return $this->request($url, null, $maxBytes, $timeoutSeconds);
        } catch (RequestFailed $failed) {
            throw NetworkFailed::fromInternal($failed);
        }
    }

    /**
     * Writes the body of a 200 response to the file and returns its size.
     * On failure the file is removed.
     *
     * @throws NetworkFailed
     */
    public function download(string $url, string $file, int $maxBytes, int $timeoutSeconds = 300): int
    {
        $sink = @fopen($file, 'wb');
        if (false === $sink) {
            throw RequestFailed::unreachable(sprintf('Cannot write the download to %s.', $file));
        }

        try {
            $this->request($url, $sink, $maxBytes, $timeoutSeconds);
        } catch (RequestFailed $failed) {
            fclose($sink);
            @unlink($file);

            throw NetworkFailed::fromInternal($failed);
        }
        fclose($sink);

        return (int) filesize($file);
    }

    /**
     * @param null|resource $sink
     *
     * @throws RequestFailed
     */
    private function request(string $url, mixed $sink, int $maxBytes, int $timeoutSeconds): string
    {
        $target = TargetUrl::parse($url);
        $origin = $target->origin();
        for ($redirects = 0;; ++$redirects) {
            $addresses = $this->guard->check($target);
            if (null !== $sink) {
                ftruncate($sink, 0);
                rewind($sink);
            }
            $response = $this->transport->get($target, $addresses, [LoopMarker::HEADER => $this->loopMarker], $sink, $maxBytes, $timeoutSeconds);
            if (200 === $response['status']) {
                return $response['body'];
            }
            if (!in_array($response['status'], [301, 302, 303, 307, 308], true) || null === $response['location']) {
                throw RequestFailed::unreachable(sprintf('%s answered with status %d.', $origin, $response['status']));
            }
            if ($redirects >= self::MAX_REDIRECTS) {
                throw RequestFailed::unreachable(sprintf('%s redirected more than %d times.', $origin, self::MAX_REDIRECTS));
            }
            $target = $target->resolve($response['location']);
            if ($target->origin() !== $origin) {
                throw RequestFailed::refused(sprintf('%s redirected to another origin.', $origin));
            }
        }
    }
}
