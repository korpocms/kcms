<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Files\Domain\PublicApi\FileDateRange;
use Kcms\Features\Files\Domain\PublicApi\FileFilter;
use Kcms\Features\Files\Domain\PublicApi\FileQuery;
use Kcms\Features\Files\Domain\PublicApi\FilesFacade;
use Kcms\Features\Files\Domain\PublicApi\FileSortField;
use Kcms\Features\Files\Domain\PublicApi\SearchFilesDenied;
use Kcms\Features\Files\Domain\PublicApi\SearchFilesFailure;
use Kcms\Features\Files\Domain\PublicApi\SearchFilesRefused;
use Kcms\Features\Files\Presentation\Api\Models\FilesSearchDateRange;
use Kcms\Features\Files\Presentation\Api\Models\FilesSearchFilter;
use Kcms\Features\Files\Presentation\Api\Models\FilesSearchRequestHydrator;
use Kcms\Features\Files\Presentation\Api\Models\HydrateFilesSearchRequestFailure;

/**
 * v1/files.search: the files and directories that match the words and
 * filters, among those the caller may read (PRD 011, ADR 044).
 */
final readonly class FilesSearchController implements OperationHandler
{
    public function __construct(private FilesFacade $files) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = FilesSearchRequestHydrator::hydrate($body);
        if ($input instanceof HydrateFilesSearchRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->files->search(new FileQuery(
            $input->words,
            $input->phrases,
            $input->excluded,
            self::filters($input->folders),
            self::filters($input->uploadedBy),
            self::filters($input->changedBy),
            self::filters($input->formats),
            self::ranges($input->uploaded),
            self::ranges($input->changed),
            // The spec allows only the enum's values.
            null === $input->sort ? FileSortField::Relevance : (FileSortField::tryFrom($input->sort->field) ?? FileSortField::Relevance),
            'desc' === $input->sort?->direction,
            $input->offset,
            $input->limit,
        ));
        if ($result instanceof SearchFilesFailure) {
            $problem = match (true) {
                $result instanceof SearchFilesDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof SearchFilesRefused => match ($result) {
                    // The spec checks every date, so the facade never refuses one from here.
                    SearchFilesRefused::InvalidDate => Problem::badRequest('A date is no valid day.'),
                    SearchFilesRefused::Unavailable,
                    SearchFilesRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(FilesModel::searchResult($result));
    }

    /**
     * @param list<FilesSearchFilter> $filters
     *
     * @return list<FileFilter>
     */
    private static function filters(array $filters): array
    {
        return array_map(static fn (FilesSearchFilter $filter): FileFilter => new FileFilter($filter->values, $filter->negated), $filters);
    }

    /**
     * @param list<FilesSearchDateRange> $ranges
     *
     * @return list<FileDateRange>
     */
    private static function ranges(array $ranges): array
    {
        return array_map(static fn (FilesSearchDateRange $range): FileDateRange => new FileDateRange($range->from, $range->to), $ranges);
    }
}
