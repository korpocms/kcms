<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Model;

/**
 * A repository the installation receives packages from (ADR 015): the URL
 * of its index, the repository name the signed index must carry, whether
 * it is the official source, the only one that may update the core, and
 * what the installation trusts about it (ADR 016). lastCheck is null
 * before the first update check of the source.
 */
final readonly class RepositorySource
{
    public function __construct(
        public string $id,
        public string $url,
        public string $repository,
        public bool $official,
        public SourceTrust $trust,
        public ?SourceCheck $lastCheck = null,
    ) {}

    /**
     * The URL of a file of the repository, such as "index.json" or an
     * archive location of the index, relative to the source URL.
     */
    public function fileUrl(string $path): string
    {
        return rtrim($this->url, '/').'/'.ltrim($path, '/');
    }
}
