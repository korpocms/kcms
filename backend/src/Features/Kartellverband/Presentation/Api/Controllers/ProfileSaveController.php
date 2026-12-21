<?php

declare(strict_types=1);

namespace Kcms\Features\Kartellverband\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Kartellverband\Domain\PublicApi\KartellverbandFacade;
use Kcms\Features\Kartellverband\Domain\PublicApi\KvNumberFailed;
use Kcms\Features\Kartellverband\Presentation\Api\Models\KvProfileInputHydrator;

/**
 * v1/kartellverband.profile.save: saves the KV number on a member's
 * profile.
 */
final readonly class ProfileSaveController implements OperationHandler
{
    public function __construct(private KartellverbandFacade $kartellverband) {}

    public function handle(Request $request): Response
    {
        $input = KvProfileInputHydrator::hydrate($request->jsonObject());

        try {
            $this->kartellverband->setKvNumber($input->memberId, $input->kvNumber);
        } catch (KvNumberFailed $failed) {
            throw KartellverbandModel::problem($failed);
        }

        return Response::model(KartellverbandModel::profile($this->kartellverband->profile($input->memberId)));
    }
}
