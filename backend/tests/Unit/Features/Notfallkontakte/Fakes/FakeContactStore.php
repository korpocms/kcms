<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Notfallkontakte\Fakes;

use Kcms\Features\Notfallkontakte\Domain\Model\Contact;
use Kcms\Features\Notfallkontakte\Domain\Ports\ContactStore;
use Kcms\Features\Notfallkontakte\Domain\Ports\ReplaceContactsFailure;

/**
 * A store that returns fixed contacts and keeps the last replacement.
 */
final class FakeContactStore implements ContactStore
{
    /** @var null|list<Contact> */
    public ?array $saved = null;

    /**
     * @param list<Contact> $current
     */
    public function __construct(private readonly array $current) {}

    public function ofMember(string $memberRef): array
    {
        return $this->current;
    }

    public function replace(string $memberRef, array $contacts): ?ReplaceContactsFailure
    {
        $this->saved = $contacts;

        return null;
    }
}
