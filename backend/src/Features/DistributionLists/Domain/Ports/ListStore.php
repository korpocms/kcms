<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Ports;

use Kcms\Features\DistributionLists\Domain\Model\DistributionList;
use Kcms\Features\DistributionLists\Domain\Model\RuleSubject;
use Kcms\Features\DistributionLists\Domain\Model\Snapshot;

interface ListStore
{
    /**
     * Every Verteiler with everything that decides who is on it, in a
     * fixed number of queries.
     */
    #[\NoDiscard]
    public function snapshot(): Snapshot|SnapshotFailure;

    /**
     * Creates the Verteiler if it is new, otherwise replaces its fields
     * and rules; choices and entries stay. On a failure nothing changes.
     */
    #[\NoDiscard]
    public function save(DistributionList $list, bool $isNew): ?SaveListFailure;

    /**
     * Deletes the Verteiler with its rules, choices, and entries.
     */
    #[\NoDiscard]
    public function delete(string $listId): ?DeleteListFailure;

    /**
     * Removes the rules for the status or position from every Verteiler.
     */
    #[\NoDiscard]
    public function forgetSubject(RuleSubject $subject): ?ForgetSubjectFailure;

    /**
     * Keeps whether the member wants to be on the Verteiler, instead of
     * an earlier choice.
     */
    #[\NoDiscard]
    public function saveChoice(string $listId, string $memberRef, bool $onList): ?SaveChoiceFailure;

    /**
     * Keeps whether the member was added to the Verteiler by hand; doing
     * so again changes nothing.
     */
    #[\NoDiscard]
    public function saveEntry(string $listId, string $memberRef, bool $isEntered): ?SaveEntryFailure;

    /**
     * Removes the choices and entries of the member from every Verteiler.
     */
    #[\NoDiscard]
    public function forgetMember(string $memberRef): ?ForgetMemberFailure;
}
