<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\TextMatching\PublicApi\MatchKind;
use Kcms\Features\Members\Domain\PublicApi\MemberHit;
use Kcms\Features\Members\Domain\PublicApi\MemberQuery;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\MemberSortField;
use Kcms\Features\Members\Domain\PublicApi\MemberStatusFilter;
use Kcms\Features\Members\Domain\PublicApi\SearchMembersDenied;
use Kcms\Features\Members\Domain\PublicApi\SearchMembersFailure;
use Kcms\Features\Members\Domain\PublicApi\SearchMembersUnavailable;
use Kcms\Features\Members\Presentation\Api\Models\HydrateMemberSearchRequestFailure;
use Kcms\Features\Members\Presentation\Api\Models\MemberSearchHit;
use Kcms\Features\Members\Presentation\Api\Models\MemberSearchRequestHydrator;
use Kcms\Features\Members\Presentation\Api\Models\MemberSearchResult;

/**
 * v1/members.search: a page of the people of the association found by
 * name, for every logged-in user (PRD 011).
 */
final readonly class MembersSearchController implements OperationHandler
{
    public function __construct(private MembersFacade $members) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = MemberSearchRequestHydrator::hydrate($body);
        if ($input instanceof HydrateMemberSearchRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $page = $this->members->search(new MemberQuery(
            $input->words,
            $input->phrases,
            $input->excluded,
            new MemberStatusFilter($input->statuses->names, $input->statuses->none, $input->statuses->negated),
            // The spec allows only the enum values.
            MemberSortField::tryFrom($input->sort->field) ?? MemberSortField::Name,
            'desc' === $input->sort->direction,
            $input->offset,
            $input->limit,
        ));
        if ($page instanceof SearchMembersFailure) {
            $problem = match (true) {
                $page instanceof SearchMembersDenied => Problem::permissionDenied($page->principalIsAnonymous),
                $page instanceof SearchMembersUnavailable => Problem::internalError(),
            };

            return $problem->toResponse();
        }

        return Response::model(new MemberSearchResult(
            array_map(
                static fn (MemberHit $hit): MemberSearchHit => new MemberSearchHit(
                    $hit->id,
                    $hit->firstName,
                    $hit->lastName,
                    $hit->nickname,
                    $hit->currentStatusId,
                    $hit->leftAt,
                    $hit->diedAt,
                    $hit->highlights,
                    $hit->nicknameHighlights,
                    MatchKind::Guess === $hit->score->kind,
                ),
                $page->members,
            ),
            $page->total,
        ));
    }
}
