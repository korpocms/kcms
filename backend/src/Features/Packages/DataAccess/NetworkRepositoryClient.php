<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\DataAccess;

use Kcms\Core\Network\PublicApi\HttpClient;
use Kcms\Core\Network\PublicApi\NetworkFailed;
use Kcms\Features\Packages\Domain\Model\UpdateRejected;
use Kcms\Features\Packages\Domain\Ports\RepositoryClient;

/**
 * Reads repositories through the guarded client of the core networking
 * module (ADR 024).
 */
final readonly class NetworkRepositoryClient implements RepositoryClient
{
    public function __construct(private HttpClient $http) {}

    public function fetch(string $url, int $maxBytes): string
    {
        try {
            return $this->http->get($url, $maxBytes);
        } catch (NetworkFailed $failed) {
            throw new UpdateRejected($failed->getMessage(), 0, $failed);
        }
    }

    public function download(string $url, string $target, int $maxBytes): void
    {
        try {
            $this->http->download($url, $target, $maxBytes);
        } catch (NetworkFailed $failed) {
            throw new UpdateRejected($failed->getMessage(), 0, $failed);
        }
    }
}
