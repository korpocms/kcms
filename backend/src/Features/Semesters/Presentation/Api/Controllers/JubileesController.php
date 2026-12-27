<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Semesters\Domain\PublicApi\JubileesDenied;
use Kcms\Features\Semesters\Domain\PublicApi\JubileesFailure;
use Kcms\Features\Semesters\Domain\PublicApi\JubileesUnavailable;
use Kcms\Features\Semesters\Domain\PublicApi\JubileeView;
use Kcms\Features\Semesters\Domain\PublicApi\SemesterJubileesView;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Features\Semesters\Presentation\Api\Models\HydrateJubileesRequestFailure;
use Kcms\Features\Semesters\Presentation\Api\Models\Jubilee;
use Kcms\Features\Semesters\Presentation\Api\Models\JubileeSemester;
use Kcms\Features\Semesters\Presentation\Api\Models\JubileesRequestHydrator;
use Kcms\Features\Semesters\Presentation\Api\Models\SemesterJubileeList;
use Kcms\Features\Semesters\Presentation\Api\Models\SemesterJubilees;

/**
 * v1/semesters.jubilees: the Semesterjubiläen of the current and the next
 * semester.
 */
final readonly class JubileesController implements OperationHandler
{
    public function __construct(private SemestersFacade $semesters) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = JubileesRequestHydrator::hydrate($body);
        if ($input instanceof HydrateJubileesRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $jubilees = $this->semesters->jubilees();
        if ($jubilees instanceof JubileesFailure) {
            $problem = match (true) {
                $jubilees instanceof JubileesDenied => Problem::permissionDenied($jubilees->principalIsAnonymous),
                $jubilees instanceof JubileesUnavailable => Problem::internalError(),
            };

            return $problem->toResponse();
        }

        return Response::model(new SemesterJubileeList(array_map(
            static fn (SemesterJubileesView $semester): SemesterJubilees => new SemesterJubilees(
                new JubileeSemester($semester->displayName, $semester->startsOn),
                array_map(static fn (JubileeView $member): Jubilee => new Jubilee($member->memberId, $member->name, $member->semesterCount), $semester->members),
            ),
            $jubilees,
        )));
    }
}
