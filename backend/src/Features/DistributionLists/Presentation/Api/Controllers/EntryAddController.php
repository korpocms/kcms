<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\DistributionLists\Domain\PublicApi\AddEntryDenied;
use Kcms\Features\DistributionLists\Domain\PublicApi\AddEntryFailure;
use Kcms\Features\DistributionLists\Domain\PublicApi\AddEntryRefused;
use Kcms\Features\DistributionLists\Domain\PublicApi\DistributionListsFacade;
use Kcms\Features\DistributionLists\Presentation\Api\Models\DistributionListEntryReferenceHydrator;
use Kcms\Features\DistributionLists\Presentation\Api\Models\HydrateDistributionListEntryReferenceFailure;

/**
 * v1/distributionLists.entries.add: adds a member to a
 * Verteiler by hand.
 */
final readonly class EntryAddController implements OperationHandler
{
    public function __construct(private DistributionListsFacade $lists) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = DistributionListEntryReferenceHydrator::hydrate($body);
        if ($input instanceof HydrateDistributionListEntryReferenceFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }
        $result = $this->lists->addEntry($input->listId, $input->memberRef);
        if ($result instanceof AddEntryFailure) {
            $problem = match (true) {
                $result instanceof AddEntryDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof AddEntryRefused => match ($result) {
                    AddEntryRefused::UnknownMember => DistributionListsModel::unknownMember(),
                    AddEntryRefused::FormerMember => DistributionListsModel::formerMember(),
                    AddEntryRefused::UnknownList => DistributionListsModel::unknownList(),
                    AddEntryRefused::EntryNotAllowed => DistributionListsModel::entryNotAllowed(),
                    AddEntryRefused::DatabaseFailed, AddEntryRefused::MembersUnavailable => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(DistributionListsModel::details($result));
    }
}
