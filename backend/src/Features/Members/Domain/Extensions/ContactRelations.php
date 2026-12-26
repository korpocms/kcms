<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Extensions;

/**
 * How members are related to each other, for address books. App
 * implements it with the features that know such relations, which this
 * feature does not know (ADR 001); they check permissions of their own.
 */
interface ContactRelations
{
    /**
     * @return ContactRelationsUnavailable|list<ContactRelation> empty for a caller who may see none
     */
    #[\NoDiscard]
    public function relations(): array|ContactRelationsUnavailable;
}
