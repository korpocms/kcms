<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Model;

/**
 * The stored state of the setup: its progress, the claim, and the wrong
 * codes entered since the last correct one.
 */
final readonly class SetupRecord
{
    public function __construct(
        public SetupProgress $progress = SetupProgress::Started,
        public ?SetupClaim $claim = null,
        public int $failedCodes = 0,
        public ?\DateTimeImmutable $lastFailedCodeAt = null,
    ) {}

    public function withProgress(SetupProgress $progress): self
    {
        return new self($progress, $this->claim, $this->failedCodes, $this->lastFailedCodeAt);
    }

    public function withClaim(?SetupClaim $claim): self
    {
        return new self($this->progress, $claim, 0, null);
    }

    public function withFailedCode(int $failedCodes, \DateTimeImmutable $failedAt): self
    {
        return new self($this->progress, $this->claim, $failedCodes, $failedAt);
    }
}
