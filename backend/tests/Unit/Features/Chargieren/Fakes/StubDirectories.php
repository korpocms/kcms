<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Chargieren\Fakes;

use Kcms\Features\Chargieren\Domain\Extensions\DirectoryHost;
use Kcms\Features\Chargieren\Domain\Extensions\DirectoryMember;
use Kcms\Features\Chargieren\Domain\Extensions\HostDirectory;
use Kcms\Features\Chargieren\Domain\Extensions\HostsFailure;
use Kcms\Features\Chargieren\Domain\Extensions\MemberDirectory;
use Kcms\Features\Chargieren\Domain\Extensions\NamesFailure;

/**
 * Members and hosts as a test sets them.
 */
final class StubDirectories implements MemberDirectory, HostDirectory
{
    /** @var list<DirectoryMember>|NamesFailure */
    public array|NamesFailure $members = [];

    /** @var HostsFailure|list<DirectoryHost> */
    public array|HostsFailure $hosts = [];

    public function names(): array|NamesFailure
    {
        return $this->members;
    }

    public function hosts(): array|HostsFailure
    {
        return $this->hosts;
    }
}
