<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Organizations\Domain\PublicApi\ApplyImportDenied;
use Kcms\Features\Organizations\Domain\PublicApi\ApplyImportFailure;
use Kcms\Features\Organizations\Domain\PublicApi\ApplyImportInvalid;
use Kcms\Features\Organizations\Domain\PublicApi\ApplyImportUnavailable;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationsFacade;
use Kcms\Features\Organizations\Presentation\Api\Models\OrganizationsImportResult;

/**
 * v1/organizations.import.apply: imports the uploaded file in one
 * transaction.
 */
final readonly class OrganizationsImportApplyController implements OperationHandler
{
    public function __construct(private OrganizationsFacade $organizations) {}

    public function handle(Request $request): Response
    {
        $bytes = ImportUpload::bytes($request);
        if ($bytes instanceof Response) {
            return $bytes;
        }

        $result = $this->organizations->applyImport($bytes);
        if ($result instanceof ApplyImportFailure) {
            $problem = match (true) {
                $result instanceof ApplyImportDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof ApplyImportInvalid => OrganizationsModel::invalidImportFile($result->location, $result->problem),
                $result instanceof ApplyImportUnavailable => match ($result) {
                    ApplyImportUnavailable::RandomnessFailed,
                    ApplyImportUnavailable::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new OrganizationsImportResult($result->added, $result->changed, $result->takenOver, $result->coloursAdded));
    }
}
