<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\DistributionLists\Domain\PublicApi\DistributionListsFacade;
use Kcms\Features\DistributionLists\Domain\PublicApi\RemoveEntryDenied;
use Kcms\Features\DistributionLists\Domain\PublicApi\RemoveEntryFailure;
use Kcms\Features\DistributionLists\Domain\PublicApi\RemoveEntryRefused;
use Kcms\Features\DistributionLists\Presentation\Api\Models\DistributionListEntryReferenceHydrator;
use Kcms\Features\DistributionLists\Presentation\Api\Models\HydrateDistributionListEntryReferenceFailure;

/**
 * v1/distributionLists.entries.remove: removes a member who was
 * added by hand from a Verteiler.
 */
final readonly class EntryRemoveController implements OperationHandler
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
        $result = $this->lists->removeEntry($input->listId, $input->memberRef);
        if ($result instanceof RemoveEntryFailure) {
            $problem = match (true) {
                $result instanceof RemoveEntryDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof RemoveEntryRefused => match ($result) {
                    RemoveEntryRefused::UnknownMember => DistributionListsModel::unknownMember(),
                    RemoveEntryRefused::FormerMember => DistributionListsModel::formerMember(),
                    RemoveEntryRefused::UnknownList => DistributionListsModel::unknownList(),
                    RemoveEntryRefused::EntryNotAllowed => DistributionListsModel::entryNotAllowed(),
                    RemoveEntryRefused::DatabaseFailed, RemoveEntryRefused::MembersUnavailable => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(DistributionListsModel::details($result));
    }
}
