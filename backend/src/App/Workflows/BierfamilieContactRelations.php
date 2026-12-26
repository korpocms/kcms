<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Features\Bierfamilie\Domain\PublicApi\BierfamilieFacade;
use Kcms\Features\Bierfamilie\Domain\PublicApi\LinksBetweenDenied;
use Kcms\Features\Bierfamilie\Domain\PublicApi\LinksBetweenFailure;
use Kcms\Features\Bierfamilie\Domain\PublicApi\LinksBetweenUnavailable;
use Kcms\Features\Members\Domain\Extensions\ContactRelation;
use Kcms\Features\Members\Domain\Extensions\ContactRelations;
use Kcms\Features\Members\Domain\Extensions\ContactRelationsUnavailable;

/**
 * The Leibbursch and the Leibfüchse of each member, for address books.
 * Nothing is lent: only who holds bierfamilie.all.view sees them.
 */
final readonly class BierfamilieContactRelations implements ContactRelations
{
    public function __construct(private BierfamilieFacade $bierfamilie) {}

    #[\NoDiscard]
    public function relations(): array|ContactRelationsUnavailable
    {
        // Every link has a day it began, so these bounds include all of them.
        $links = $this->bierfamilie->linksBetween('0000-01-01', '9999-12-31');
        if ($links instanceof LinksBetweenFailure) {
            return match (true) {
                $links instanceof LinksBetweenDenied => [],
                $links instanceof LinksBetweenUnavailable => ContactRelationsUnavailable::Failed,
            };
        }

        $relations = [];
        foreach ($links as $link) {
            $relations[] = new ContactRelation($link->leibfuxId, 'Leibbursch', $link->leibburschId);
            $relations[] = new ContactRelation($link->leibburschId, 'Leibfux', $link->leibfuxId);
        }

        return $relations;
    }
}
