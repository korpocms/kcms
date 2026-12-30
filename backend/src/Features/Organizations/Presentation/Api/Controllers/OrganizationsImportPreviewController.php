<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Organizations\Domain\PublicApi\ImportChangeView;
use Kcms\Features\Organizations\Domain\PublicApi\ImportItemView;
use Kcms\Features\Organizations\Domain\PublicApi\ImportTakeoverView;
use Kcms\Features\Organizations\Domain\PublicApi\ImportUnresolvedView;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationsFacade;
use Kcms\Features\Organizations\Domain\PublicApi\PreviewImportDenied;
use Kcms\Features\Organizations\Domain\PublicApi\PreviewImportFailure;
use Kcms\Features\Organizations\Domain\PublicApi\PreviewImportInvalid;
use Kcms\Features\Organizations\Domain\PublicApi\PreviewImportUnavailable;
use Kcms\Features\Organizations\Presentation\Api\Models\ImportChange;
use Kcms\Features\Organizations\Presentation\Api\Models\ImportItem;
use Kcms\Features\Organizations\Presentation\Api\Models\ImportTakeover;
use Kcms\Features\Organizations\Presentation\Api\Models\ImportUnresolved;
use Kcms\Features\Organizations\Presentation\Api\Models\OrganizationsImportPreview;

/**
 * v1/organizations.import.preview: what importing the uploaded file would
 * do, without saving anything.
 */
final readonly class OrganizationsImportPreviewController implements OperationHandler
{
    public function __construct(private OrganizationsFacade $organizations) {}

    public function handle(Request $request): Response
    {
        $bytes = ImportUpload::bytes($request);
        if ($bytes instanceof Response) {
            return $bytes;
        }

        $preview = $this->organizations->previewImport($bytes);
        if ($preview instanceof PreviewImportFailure) {
            $problem = match (true) {
                $preview instanceof PreviewImportDenied => Problem::permissionDenied($preview->principalIsAnonymous),
                $preview instanceof PreviewImportInvalid => OrganizationsModel::invalidImportFile($preview->location, $preview->problem),
                $preview instanceof PreviewImportUnavailable => match ($preview) {
                    PreviewImportUnavailable::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new OrganizationsImportPreview(
            array_map(self::item(...), $preview->added),
            array_map(static fn (ImportChangeView $change): ImportChange => new ImportChange($change->item->key, $change->item->title, $change->item->city, $change->fields), $preview->changed),
            array_map(static fn (ImportTakeoverView $takeover): ImportTakeover => new ImportTakeover($takeover->item->key, $takeover->item->title, $takeover->item->city, $takeover->cleared), $preview->takenOver),
            array_map(self::item(...), $preview->ambiguous),
            $preview->unchanged,
            $preview->unknownColours,
            array_map(static fn (ImportUnresolvedView $unresolved): ImportUnresolved => new ImportUnresolved($unresolved->key, $unresolved->field, $unresolved->missing), $preview->unresolved),
        ));
    }

    private static function item(ImportItemView $item): ImportItem
    {
        return new ImportItem($item->key, $item->title, $item->city);
    }
}
