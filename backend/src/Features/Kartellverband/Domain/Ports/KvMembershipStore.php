<?php

declare(strict_types=1);

namespace Kcms\Features\Kartellverband\Domain\Ports;

use Kcms\Features\Kartellverband\Domain\Model\KvMembership;

interface KvMembershipStore
{
    public function ofMember(string $memberRef): ?KvMembership;

    public function byNumber(string $kvNumber): ?KvMembership;

    public function save(KvMembership $membership): void;

    public function delete(string $memberRef): void;
}
