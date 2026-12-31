<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Model;

/**
 * One update of the core from its bound source, with its
 * saved progress, so the update run continues it across scheduler runs
 * (ADR 018).
 *
 * The progress holds what a rollback needs, such as the code directory
 * that was active before, and markers of what has happened, such as a
 * taken snapshot.
 */
final readonly class PackageUpdate
{
    public const int MAX_ATTEMPTS = 3;

    /**
     * @param array<string, string> $progress
     * @param \DateTimeImmutable    $changedAt when the update was last saved
     */
    public function __construct(
        public string $id,
        public IndexEntry $entry,
        public string $fromVersion,
        public string $sourceId,
        public UpdateStatus $status,
        public UpdateStep $step,
        public int $attempts,
        public ?string $lastError,
        public array $progress,
        public ?\DateTimeImmutable $stepStartedAt,
        public ?\DateTimeImmutable $retryAt,
        public \DateTimeImmutable $createdAt,
        public \DateTimeImmutable $changedAt,
    ) {}

    public static function found(string $id, UpdateCandidate $candidate, \DateTimeImmutable $now): self
    {
        return new self($id, $candidate->entry, $candidate->installed->version, $candidate->installed->sourceId, UpdateStatus::Pending, UpdateStep::Download, 0, null, [], null, null, $now, $now);
    }

    /**
     * The superseded update as found again: from the start, with every
     * attempt left and what the index and the installation say now.
     */
    public function reopened(UpdateCandidate $candidate, \DateTimeImmutable $now): self
    {
        return new self($this->id, $candidate->entry, $candidate->installed->version, $candidate->installed->sourceId, UpdateStatus::Pending, UpdateStep::Download, 0, null, [], null, null, $this->createdAt, $now);
    }

    public function packageId(): string
    {
        return $this->entry->id;
    }

    public function type(): PackageType
    {
        return $this->entry->type;
    }

    public function toVersion(): string
    {
        return $this->entry->version;
    }

    public function progress(string $key): ?string
    {
        return $this->progress[$key] ?? null;
    }

    public function withStatus(UpdateStatus $status): self
    {
        return $this->copy(status: $status);
    }

    /**
     * The update at the next step; the step is not started yet.
     */
    public function at(UpdateStep $step): self
    {
        return $this->copy(step: $step, stepStartedAt: null, clearStepStartedAt: true);
    }

    public function startingStep(\DateTimeImmutable $now): self
    {
        return $this->copy(stepStartedAt: $now);
    }

    /**
     * @param array<string, string> $progress merged into the saved progress
     */
    public function withProgress(array $progress): self
    {
        return $this->copy(progress: [...$this->progress, ...$progress]);
    }

    /**
     * The update after a failed attempt: pending again from the start with
     * the given retry time, or abandoned after the last allowed attempt.
     *
     * @param array<string, string> $progress replaces the saved progress
     */
    public function failed(string $error, \DateTimeImmutable $retryAt, array $progress): self
    {
        $attempts = $this->attempts + 1;

        return new self(
            $this->id,
            $this->entry,
            $this->fromVersion,
            $this->sourceId,
            $attempts >= self::MAX_ATTEMPTS ? UpdateStatus::Abandoned : UpdateStatus::Pending,
            UpdateStep::Download,
            $attempts,
            mb_substr($error, 0, 1024),
            $progress,
            null,
            $retryAt,
            $this->createdAt,
            $this->changedAt,
        );
    }

    /**
     * @param null|array<string, string> $progress
     */
    private function copy(
        ?UpdateStatus $status = null,
        ?UpdateStep $step = null,
        ?array $progress = null,
        ?\DateTimeImmutable $stepStartedAt = null,
        bool $clearStepStartedAt = false,
    ): self {
        return new self(
            $this->id,
            $this->entry,
            $this->fromVersion,
            $this->sourceId,
            $status ?? $this->status,
            $step ?? $this->step,
            $this->attempts,
            $this->lastError,
            $progress ?? $this->progress,
            $clearStepStartedAt ? null : ($stepStartedAt ?? $this->stepStartedAt),
            $this->retryAt,
            $this->createdAt,
            $this->changedAt,
        );
    }
}
