<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\PublicApi;

/**
 * What a result opens, and the IDs that address it: the ID of a member,
 * semester, directory, or file, also the directory a file lies in, and
 * the semester, position, and member of an assignment. IDs a type does
 * not have are null.
 */
final readonly class ResultTarget
{
    public function __construct(
        public ResultTargetType $type,
        public ?string $id,
        public ?string $directoryId,
        public ?string $semesterId,
        public ?string $positionId,
        public ?string $memberId,
    ) {}
}
