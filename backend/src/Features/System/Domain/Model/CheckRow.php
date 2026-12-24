<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\Model;

/**
 * The results of one check over a range (ADR 045).
 */
final readonly class CheckRow
{
    /**
     * @param null|string    $operation the operation key of a budget check
     * @param list<CheckRun> $runs      in time order
     */
    public function __construct(
        public CheckKind $kind,
        public ?string $operation,
        public array $runs,
    ) {}
}
