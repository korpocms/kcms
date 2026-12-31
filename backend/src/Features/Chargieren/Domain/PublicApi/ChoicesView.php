<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\PublicApi;

/**
 * What a Chargiertermin can be given: its host and its participants.
 */
final readonly class ChoicesView
{
    /**
     * @param list<HostView>   $hosts
     * @param list<MemberView> $members
     */
    public function __construct(
        public array $hosts,
        public array $members,
    ) {}
}
