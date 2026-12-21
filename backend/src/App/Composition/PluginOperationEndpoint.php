<?php

declare(strict_types=1);

namespace Kcms\App\Composition;

use Kcms\App\Plugins\PluginOperation;
use Kcms\Core\Http\PublicApi\HttpProblem;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\PluginApi\PluginError;

/**
 * Handles a request to a plugin operation: the JSON body goes to the
 * plugin, its result becomes the response, and an error it chose becomes
 * problem details. Other errors reach the router, which logs them and
 * answers 500.
 */
final readonly class PluginOperationEndpoint implements OperationHandler
{
    public function __construct(private PluginOperation $operation) {}

    public function handle(Request $request): Response
    {
        try {
            return Response::json($this->operation->invoke($request->jsonObject()));
        } catch (PluginError $error) {
            throw new HttpProblem(self::problem($error), $error);
        }
    }

    private static function problem(PluginError $error): Problem
    {
        $title = match ($error->status) {
            400 => 'Bad Request',
            401 => 'Unauthorized',
            403 => 'Forbidden',
            404 => 'Not Found',
            409 => 'Conflict',
            default => 'Unprocessable Content',
        };

        return new Problem($error->status, $title, $error->getMessage(), $error->businessCode);
    }
}
