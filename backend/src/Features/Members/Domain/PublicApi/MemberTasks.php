<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

/**
 * The caller's own member, null without one, and the open tasks of their
 * profile data.
 *
 * @see MembersFacade::tasks()
 */
final readonly class MemberTasks
{
    /**
     * @param list<MemberTask> $tasks
     */
    public function __construct(
        public ?string $memberId,
        public array $tasks,
    ) {}
}
