<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Members\Domain\PublicApi\DirectoryPerson;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Presentation\Api\Models;
use Kcms\Features\Members\Presentation\Api\Models\DirectoryRequestHydrator;

/**
 * v1/members.directory: the people of the association for every
 * logged-in user.
 */
final readonly class DirectoryController implements OperationHandler
{
    public function __construct(private MembersFacade $members) {}

    public function handle(Request $request): Response
    {
        DirectoryRequestHydrator::hydrate($request->jsonObject());
        $directory = $this->members->directory();

        return Response::model(new Models\Directory(
            array_map(
                static fn (DirectoryPerson $person): Models\DirectoryPerson => new Models\DirectoryPerson($person->id, $person->firstName, $person->lastName, $person->statusId, $person->joinedOn, $person->leftAt, $person->diedAt),
                $directory->people,
            ),
            array_map(MembersModel::status(...), $directory->statuses),
            $directory->includesFormer,
        ));
    }
}
