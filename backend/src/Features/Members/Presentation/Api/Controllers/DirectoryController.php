<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Members\Domain\PublicApi\DirectoryDenied;
use Kcms\Features\Members\Domain\PublicApi\DirectoryFailure;
use Kcms\Features\Members\Domain\PublicApi\DirectoryPerson;
use Kcms\Features\Members\Domain\PublicApi\DirectoryUnavailable;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Presentation\Api\Models;
use Kcms\Features\Members\Presentation\Api\Models\DirectoryRequestHydrator;
use Kcms\Features\Members\Presentation\Api\Models\HydrateDirectoryRequestFailure;

/**
 * v1/members.directory: the people of the association for every
 * logged-in user.
 */
final readonly class DirectoryController implements OperationHandler
{
    public function __construct(private MembersFacade $members) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = DirectoryRequestHydrator::hydrate($body);
        if ($input instanceof HydrateDirectoryRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $directory = $this->members->directory();
        if ($directory instanceof DirectoryFailure) {
            $problem = match (true) {
                $directory instanceof DirectoryDenied => Problem::permissionDenied($directory->principalIsAnonymous),
                $directory instanceof DirectoryUnavailable => match ($directory) {
                    DirectoryUnavailable::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new Models\Directory(
            array_map(
                static fn (DirectoryPerson $person): Models\DirectoryPerson => new Models\DirectoryPerson($person->id, $person->firstName, $person->lastName, $person->statusId, $person->joinedOn, $person->leftAt, $person->diedAt, $person->nickname, $person->hasPhoto, $person->nextBirthday),
                $directory->people,
            ),
            array_map(MembersModel::status(...), $directory->statuses),
            $directory->includesFormer,
        ));
    }
}
