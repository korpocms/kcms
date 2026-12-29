<?php

declare(strict_types=1);

namespace Kcms\Core\Rendering\PublicApi;

use Kcms\Core\Rendering\Internal\RenderTemplateFailure;
use Kcms\Core\Rendering\Internal\TemplateEngine;
use Latte\ContentType;
use Psr\Log\LoggerInterface;

/**
 * Renders Latte templates into HTML (ADR 028). Every value of the state is
 * escaped for the place it is printed at, except Html, which is finished.
 *
 * Templates and states follow the rules of TextRenderer: one readonly
 * state object per template, and paths inside the template root.
 */
final readonly class HtmlRenderer
{
    private TemplateEngine $engine;

    /**
     * @param string $cacheDirectory where compiled templates are written;
     *                               disposable, never reachable from the web
     * @param string $templateRoot   absolute directory that every template
     *                               path must stay inside
     */
    public function __construct(string $cacheDirectory, string $templateRoot, LoggerInterface $logger)
    {
        $this->engine = new TemplateEngine($cacheDirectory, $templateRoot, $logger, ContentType::Html);
    }

    /**
     * @param string $templatePath absolute, or relative to the template root
     * @param object $state        the template's state; its public
     *                             properties become the template's variables
     */
    #[\NoDiscard]
    public function render(string $templatePath, object $state): Html|RenderHtmlFailure
    {
        $html = $this->engine->render($templatePath, $state);
        if ($html instanceof RenderTemplateFailure) {
            return match ($html) {
                RenderTemplateFailure::TemplateMissing => RenderHtmlFailure::TemplateMissing,
                RenderTemplateFailure::TemplateInvalid => RenderHtmlFailure::TemplateInvalid,
                RenderTemplateFailure::FileAccessFailed => RenderHtmlFailure::FileAccessFailed,
            };
        }

        return new Html($html);
    }
}
