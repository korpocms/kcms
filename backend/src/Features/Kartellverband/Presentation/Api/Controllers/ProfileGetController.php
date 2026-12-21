<?php

declare(strict_types=1);

namespace Kcms\Features\Kartellverband\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Kartellverband\Domain\PublicApi\KartellverbandFacade;
use Kcms\Features\Kartellverband\Presentation\Api\Models\KvProfileReferenceHydrator;

/**
 * v1/kartellverband.profile.get: the KV section of a member's profile.
 */
final readonly class ProfileGetController implements OperationHandler
{
    public function __construct(private KartellverbandFacade $kartellverband) {}

    public function handle(Request $request): Response
    {
        $input = KvProfileReferenceHydrator::hydrate($request->jsonObject());

        return Response::model(KartellverbandModel::profile($this->kartellverband->profile($input->memberId)));
    }
}
