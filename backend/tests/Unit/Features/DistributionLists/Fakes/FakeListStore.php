<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\DistributionLists\Fakes;

use Kcms\Features\DistributionLists\Domain\Model\DistributionList;
use Kcms\Features\DistributionLists\Domain\Model\RuleSubject;
use Kcms\Features\DistributionLists\Domain\Model\Snapshot;
use Kcms\Features\DistributionLists\Domain\Ports\DeleteListFailure;
use Kcms\Features\DistributionLists\Domain\Ports\ForgetMemberFailure;
use Kcms\Features\DistributionLists\Domain\Ports\ForgetSubjectFailure;
use Kcms\Features\DistributionLists\Domain\Ports\ListStore;
use Kcms\Features\DistributionLists\Domain\Ports\SaveChoiceFailure;
use Kcms\Features\DistributionLists\Domain\Ports\SaveEntryFailure;
use Kcms\Features\DistributionLists\Domain\Ports\SaveListFailure;
use Kcms\Features\DistributionLists\Domain\Ports\SnapshotFailure;

/**
 * A store with a fixed snapshot that keeps what was saved last.
 */
final class FakeListStore implements ListStore
{
    public ?DistributionList $saved = null;

    public ?bool $savedAsNew = null;

    /** @var list<array{string, string, bool}> the list, the member, and whether they want to be on it */
    public array $choices = [];

    /** @var list<array{string, string, bool}> the list, the member, and whether they are added by hand */
    public array $entries = [];

    public function __construct(
        private readonly Snapshot|SnapshotFailure $snapshot,
        private readonly ?SaveListFailure $saveFailure = null,
        private readonly ?SaveChoiceFailure $choiceFailure = null,
        private readonly ?SaveEntryFailure $entryFailure = null,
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

    public function saveChoice(string $listId, string $memberRef, bool $onList): ?SaveChoiceFailure
    {
        $this->choices[] = [$listId, $memberRef, $onList];

        return $this->choiceFailure;
    }

    public function saveEntry(string $listId, string $memberRef, bool $isEntered): ?SaveEntryFailure
    {
        $this->entries[] = [$listId, $memberRef, $isEntered];

        return $this->entryFailure;
    }

    public function forgetMember(string $memberRef): ?ForgetMemberFailure
    {
        return null;
    }
}
