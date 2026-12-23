<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\Extensions;

/**
 * What a result opens: its type and the IDs that address it. A member,
 * semester, directory, or file has its ID; a file also the directory it
 * lies in; an assignment the semester, position, and member.
 */
final readonly class Target
{
    private function __construct(
        public TargetType $type,
        public ?string $id = null,
        public ?string $directoryId = null,
        public ?string $semesterId = null,
        public ?string $positionId = null,
        public ?string $memberId = null,
    ) {}

    public static function member(string $id): self
    {
        return new self(TargetType::Member, $id);
    }

    public static function semester(string $id): self
    {
        return new self(TargetType::Semester, $id);
    }

    public static function assignment(string $semesterId, string $positionId, string $memberId): self
    {
        return new self(TargetType::Assignment, semesterId: $semesterId, positionId: $positionId, memberId: $memberId);
    }

    public static function directory(string $id): self
    {
        return new self(TargetType::Directory, $id);
    }

    /** A file, in the directory it lies in, which is null at the root. */
    public static function file(string $id, ?string $directoryId): self
    {
        return new self(TargetType::File, $id, $directoryId);
    }

    /** A key that is the same for two targets exactly when they open the same record. */
    public function key(): string
    {
        return implode("\0", [$this->type->value, $this->id ?? '', $this->directoryId ?? '', $this->semesterId ?? '', $this->positionId ?? '', $this->memberId ?? '']);
    }
}
