<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Core\TextMatching\PublicApi\MatchKind;
use Kcms\Features\Omnisearch\Domain\PublicApi\KindAnswer;
use Kcms\Features\Omnisearch\Domain\PublicApi\KindQuery;
use Kcms\Features\Omnisearch\Domain\PublicApi\OmnisearchFacade;
use Kcms\Features\Omnisearch\Domain\PublicApi\OmnisearchRequest as QueryRequest;
use Kcms\Features\Omnisearch\Domain\PublicApi\QueryCriteria;
use Kcms\Features\Omnisearch\Domain\PublicApi\QueryDate;
use Kcms\Features\Omnisearch\Domain\PublicApi\QueryDateField;
use Kcms\Features\Omnisearch\Domain\PublicApi\QueryDenied;
use Kcms\Features\Omnisearch\Domain\PublicApi\QueryFailure;
use Kcms\Features\Omnisearch\Domain\PublicApi\QueryFilter;
use Kcms\Features\Omnisearch\Domain\PublicApi\QueryRefused;
use Kcms\Features\Omnisearch\Domain\PublicApi\QuerySort;
use Kcms\Features\Omnisearch\Domain\PublicApi\QueryUnknownFilter;
use Kcms\Features\Omnisearch\Domain\PublicApi\ResultDetail;
use Kcms\Features\Omnisearch\Domain\PublicApi\ResultKind;
use Kcms\Features\Omnisearch\Domain\PublicApi\ResultTargetType;
use Kcms\Features\Omnisearch\Domain\PublicApi\ResultView;
use Kcms\Features\Omnisearch\Presentation\Api\Models\HydrateOmnisearchRequestFailure;
use Kcms\Features\Omnisearch\Presentation\Api\Models\OmnisearchAnswer;
use Kcms\Features\Omnisearch\Presentation\Api\Models\OmnisearchAnswerBest;
use Kcms\Features\Omnisearch\Presentation\Api\Models\OmnisearchCriteria;
use Kcms\Features\Omnisearch\Presentation\Api\Models\OmnisearchDate;
use Kcms\Features\Omnisearch\Presentation\Api\Models\OmnisearchDetail;
use Kcms\Features\Omnisearch\Presentation\Api\Models\OmnisearchErrorCode;
use Kcms\Features\Omnisearch\Presentation\Api\Models\OmnisearchFilter;
use Kcms\Features\Omnisearch\Presentation\Api\Models\OmnisearchKindAnswer;
use Kcms\Features\Omnisearch\Presentation\Api\Models\OmnisearchKindQuery;
use Kcms\Features\Omnisearch\Presentation\Api\Models\OmnisearchRequestHydrator;
use Kcms\Features\Omnisearch\Presentation\Api\Models\OmnisearchResult;
use Kcms\Features\Omnisearch\Presentation\Api\Models\OmnisearchTarget;

/**
 * v1/omnisearch.query: the global search.
 */
final readonly class OmnisearchQueryController implements OperationHandler
{
    public function __construct(private OmnisearchFacade $omnisearch) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = OmnisearchRequestHydrator::hydrate($body);
        if ($input instanceof HydrateOmnisearchRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $answer = $this->omnisearch->query(new QueryRequest(array_map(
            static fn (OmnisearchKindQuery $kind): KindQuery => new KindQuery(
                ResultKind::tryFrom($kind->kind) ?? throw new Unrecoverable('the hydrator accepts only the kinds of the spec'),
                array_map(self::criteria(...), $kind->criteria),
            ),
            $input->kinds,
        )));
        if ($answer instanceof QueryFailure) {
            $problem = match (true) {
                $answer instanceof QueryDenied => Problem::permissionDenied($answer->principalIsAnonymous),
                $answer instanceof QueryRefused => match ($answer) {
                    QueryRefused::TooManyTexts => Problem::badRequest(sprintf('Criteria have at most %d words and phrases together.', QueryCriteria::MAX_TEXTS)),
                    QueryRefused::InvalidDate => Problem::badRequest('A date is no valid day.'),
                },
                $answer instanceof QueryUnknownFilter => Problem::businessError(
                    OmnisearchErrorCode::UnknownFilter->value,
                    sprintf('The filter "%s" does not apply to the kind "%s".', $answer->name, $answer->kind->value),
                ),
            };

            return $problem->toResponse();
        }

        return Response::model(new OmnisearchAnswer(
            null === $answer->best ? null : new OmnisearchAnswerBest(...self::result($answer->best)),
            array_map(
                static fn (KindAnswer $kind): OmnisearchKindAnswer => new OmnisearchKindAnswer(
                    $kind->kind->value,
                    array_map(static fn (ResultView $result): OmnisearchResult => new OmnisearchResult(...self::result($result)), $kind->results),
                    $kind->total,
                    $kind->isUnavailable,
                    ResultTargetType::Directory === $kind->scope?->type ? $kind->scope->id : null,
                ),
                $answer->kinds,
            ),
            array_map(static fn (ResultView $result): OmnisearchResult => new OmnisearchResult(...self::result($result)), $answer->related),
        ));
    }

    private static function criteria(OmnisearchCriteria $criteria): QueryCriteria
    {
        return new QueryCriteria(
            $criteria->words,
            $criteria->phrases,
            $criteria->excluded,
            array_map(static fn (OmnisearchFilter $filter): QueryFilter => new QueryFilter($filter->name, $filter->values, $filter->negated), $criteria->filters),
            array_map(static fn (OmnisearchDate $date): QueryDate => new QueryDate(QueryDateField::tryFrom($date->field) ?? throw new Unrecoverable('the hydrator accepts only the date fields of the spec'), $date->from, $date->to), $criteria->dates),
            null === $criteria->sort ? null : new QuerySort($criteria->sort->field, 'desc' === $criteria->sort->direction),
        );
    }

    /**
     * The arguments of a result model, the same for the best result and
     * the others. A result is guessed when its name is only written or
     * sounds similar to the words.
     *
     * @return array{string, string, list<OmnisearchDetail>, list<list<int>>, float, OmnisearchTarget, bool}
     */
    private static function result(ResultView $result): array
    {
        return [
            $result->kind->value,
            $result->title,
            array_map(static fn (ResultDetail $detail): OmnisearchDetail => new OmnisearchDetail(
                $detail->type->value,
                $detail->value,
                array_map(static fn (array $range): array => [$range[0], $range[1]], $detail->highlights),
            ), $result->details),
            array_map(static fn (array $range): array => [$range[0], $range[1]], $result->highlights),
            $result->score->value(),
            new OmnisearchTarget($result->target->type->value, $result->target->id, $result->target->directoryId, $result->target->semesterId, $result->target->positionId, $result->target->memberId),
            MatchKind::Guess === $result->score->kind,
        ];
    }
}
