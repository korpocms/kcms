<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Model;

/**
 * A plugin in the registry of installed packages (ADR 013): its version,
 * the source it is bound to (ADR 015), its state, and its directory. A
 * plugin without a source is a directory linked in the development
 * release.
 */
final readonly class PluginRecord
{
    public function __construct(
        public string $id,
        public string $version,
        public ?string $sourceId,
        public PluginState $state,
        public string $path,
        public \DateTimeImmutable $installedAt,
        public ?string $failedReason = null,
    ) {}

    public function isLinked(): bool
    {
        return null === $this->sourceId;
    }

    public function withState(PluginState $state, ?string $failedReason = null): self
    {
        return new self($this->id, $this->version, $this->sourceId, $state, $this->path, $this->installedAt, $failedReason);
    }
}
