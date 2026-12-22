<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Packages\Fakes;

use Kcms\Features\Packages\Domain\Model\RepositorySource;
use Kcms\Features\Packages\Domain\Model\SourceTrust;
use Kcms\Features\Packages\Domain\Ports\DownloadPackageFailure;
use Kcms\Features\Packages\Domain\Ports\DownloadPackageUnexpectedStatus;
use Kcms\Features\Packages\Domain\Ports\FetchFailure;
use Kcms\Features\Packages\Domain\Ports\FetchUnexpectedStatus;
use Kcms\Features\Packages\Domain\Ports\RecordCheckFailure;
use Kcms\Features\Packages\Domain\Ports\RepositoryClient;
use Kcms\Features\Packages\Domain\Ports\SourceStore;

/**
 * A repository with its files in memory, and the source store with that
 * one source.
 */
final class FakeRepository implements RepositoryClient, SourceStore
{
    /** @var array<string, string> file contents by URL */
    public array $files = [];

    public RepositorySource $source;

    /** @var list<array{SourceTrust, ?string}> */
    public array $checks = [];

    public function __construct(bool $official = true, string $rootKey = '')
    {
        $this->source = new RepositorySource('source-1', 'https://packages.example/', 'kcms-test', $official, new SourceTrust($rootKey));
    }

    #[\NoDiscard]
    public function fetch(string $url, int $maxBytes): FetchFailure|string
    {
        return $this->files[$url] ?? new FetchUnexpectedStatus(404);
    }

    #[\NoDiscard]
    public function download(string $url, string $target, int $maxBytes): ?DownloadPackageFailure
    {
        if (!isset($this->files[$url])) {
            return new DownloadPackageUnexpectedStatus(404);
        }
        file_put_contents($target, $this->files[$url]);

        return null;
    }

    #[\NoDiscard]
    public function all(): array
    {
        return [$this->source];
    }

    #[\NoDiscard]
    public function recordCheck(string $sourceId, SourceTrust $trust, \DateTimeImmutable $checkedAt, ?string $error): ?RecordCheckFailure
    {
        $this->checks[] = [$trust, $error];
        if (null === $error) {
            $this->source = new RepositorySource($this->source->id, $this->source->url, $this->source->repository, $this->source->official, $trust);
        }

        return null;
    }
}
