<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\DistributionLists\Fakes;

use Kcms\Features\DistributionLists\Domain\Model\DistributionList;
use Kcms\Features\DistributionLists\Domain\Model\RuleSubject;
use Kcms\Features\DistributionLists\Domain\Model\Snapshot;
use Kcms\Features\DistributionLists\Domain\Ports\DeleteListFailure;
use Kcms\Features\DistributionLists\Domain\Ports\ForgetSubjectFailure;
use Kcms\Features\DistributionLists\Domain\Ports\ListStore;
use Kcms\Features\DistributionLists\Domain\Ports\SaveListFailure;
use Kcms\Features\DistributionLists\Domain\Ports\SnapshotFailure;

/**
 * A store with a fixed snapshot that keeps what was saved last.
 */
final class FakeListStore implements ListStore
{
    public ?DistributionList $saved = null;

    public ?bool $savedAsNew = null;

    public function __construct(
        private readonly Snapshot|SnapshotFailure $snapshot,
        private readonly ?SaveListFailure $saveFailure = null,
    ) {}

    public function snapshot(): Snapshot|SnapshotFailure
    {
        return $this->snapshot;
    }

    public function save(DistributionList $list, bool $isNew): ?SaveListFailure
    {
        $this->saved = $list;
        $this->savedAsNew = $isNew;

        return $this->saveFailure;
    }

    public function delete(string $listId): DeleteListFailure
    {
        return DeleteListFailure::UnknownList;
    }

    public function forgetSubject(RuleSubject $subject): ?ForgetSubjectFailure
    {
        return null;
    }
}
