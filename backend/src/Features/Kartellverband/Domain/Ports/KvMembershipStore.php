<?php

declare(strict_types=1);

namespace Kcms\Features\Kartellverband\Domain\Ports;

use Kcms\Features\Kartellverband\Domain\Model\KvMembership;

interface KvMembershipStore
{
    #[\NoDiscard]
    public function ofMember(string $memberRef): KvMembership|MembershipOfMemberFailure;

    #[\NoDiscard]
    public function byNumber(string $kvNumber): KvMembership|MembershipByNumberFailure;

    #[\NoDiscard]
    public function save(KvMembership $membership): ?SaveMembershipFailure;

    #[\NoDiscard]
    public function delete(string $memberRef): ?DeleteMembershipFailure;
}
