<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Affiliations\Fakes;

use Kcms\Features\Affiliations\Domain\Extensions\DirectoryMember;
use Kcms\Features\Affiliations\Domain\Extensions\DirectoryOrganization;
use Kcms\Features\Affiliations\Domain\Extensions\IsVisibleFailure;
use Kcms\Features\Affiliations\Domain\Extensions\MemberDirectory;
use Kcms\Features\Affiliations\Domain\Extensions\MembersFailure;
use Kcms\Features\Affiliations\Domain\Extensions\OrganizationDirectory;
use Kcms\Features\Affiliations\Domain\Extensions\OrganizationsFailure;

/**
 * Members and organizations as a test sets them: every member is visible
 * by default.
 */
final class StubDirectories implements MemberDirectory, OrganizationDirectory
{
    public bool|IsVisibleFailure $isVisible = true;

    /** @var list<DirectoryMember>|MembersFailure */
    public array|MembersFailure $members = [];

    /** @var list<DirectoryOrganization>|OrganizationsFailure */
    public array|OrganizationsFailure $organizations = [];

    public function isVisible(string $memberId): bool|IsVisibleFailure
    {
        return $this->isVisible;
    }

    public function members(): array|MembersFailure
    {
        return $this->members;
    }

    public function organizations(): array|OrganizationsFailure
    {
        return $this->organizations;
    }
}
