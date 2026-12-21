<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

use Kcms\Features\Packages\Domain\Model\RepositorySource;
use Kcms\Features\Packages\Domain\Model\SourceTrust;

/**
 * The repository sources of the installation (ADR 015).
 */
interface SourceStore
{
    /**
     * @return list<RepositorySource>
     */
    public function all(): array;

    /**
     * Records the outcome of an update check: the trust state of an
     * accepted index, which never goes back, or the error that rejected it.
     */
    public function recordCheck(string $sourceId, SourceTrust $trust, \DateTimeImmutable $checkedAt, ?string $error): void;
}
