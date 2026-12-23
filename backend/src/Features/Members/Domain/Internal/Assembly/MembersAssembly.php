<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Internal\Assembly;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Features\Members\DataAccess\DirectoryPhotoFiles;
use Kcms\Features\Members\DataAccess\DoctrineTransaction;
use Kcms\Features\Members\DataAccess\SqlMemberStore;
use Kcms\Features\Members\Domain\Extensions\StatusDeletionListener;
use Kcms\Features\Members\Domain\Internal\MemberSearch;
use Kcms\Features\Members\Domain\Internal\MemberService;
use Kcms\Features\Members\Domain\Internal\Photos;
use Psr\Log\LoggerInterface;

/**
 * Builds the internal objects of the Members feature (ADR 026).
 */
final class MembersAssembly
{
    private ?MemberService $members = null;

    private ?Photos $photos = null;

    private ?MemberSearch $search = null;

    /**
     * @param string                       $photoDirectory          where the photos of members are stored
     * @param list<StatusDeletionListener> $statusDeletionListeners the features that remove their data of a deleted status
     */
    public function __construct(
        private readonly Persistence $persistence,
        private readonly Clock $clock,
        private readonly LoggerInterface $logger,
        private readonly string $photoDirectory,
        private readonly array $statusDeletionListeners = [],
    ) {}

    public function members(): MemberService
    {
        return $this->members ??= new MemberService(
            new SqlMemberStore($this->persistence, $this->logger),
            $this->clock,
            new DoctrineTransaction($this->persistence, $this->logger),
            $this->logger,
            $this->statusDeletionListeners,
        );
    }

    public function search(): MemberSearch
    {
        return $this->search ??= new MemberSearch(new SqlMemberStore($this->persistence, $this->logger), $this->clock);
    }

    public function photos(): Photos
    {
        return $this->photos ??= new Photos(new SqlMemberStore($this->persistence, $this->logger), new DirectoryPhotoFiles($this->photoDirectory, $this->logger));
    }
}
