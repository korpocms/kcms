<?php

declare(strict_types=1);

namespace Kcms\Features\Bierfamilie\Domain\Ports;

use Kcms\Features\Bierfamilie\Domain\Model\LeibburschLink;

interface LeibburschStore
{
    /**
     * The member's link to the Leibbursch and the links of the Leibfüchse
     * to the member, oldest first.
     *
     * @return LinksOfFailure|list<LeibburschLink>
     */
    #[\NoDiscard]
    public function linksOf(string $memberRef): array|LinksOfFailure;

    #[\NoDiscard]
    public function save(LeibburschLink $link): ?SaveLinkFailure;

    #[\NoDiscard]
    public function delete(string $memberRef): ?DeleteLinkFailure;

    /**
     * Deletes the member's link to the Leibbursch and the links of the
     * Leibfüchse to the member.
     */
    #[\NoDiscard]
    public function deleteMember(string $memberRef): ?DeleteMemberLinksFailure;
}
