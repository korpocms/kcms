<?php

declare(strict_types=1);

namespace Kcms\Features\Alpha\Domain\Ports;

use Kcms\Features\Alpha\Domain\Model\Member;

interface MemberRepository
{
    public function find(string $name): ?Member;
}
