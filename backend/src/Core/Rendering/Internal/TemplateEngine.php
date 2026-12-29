<?php

declare(strict_types=1);

namespace Kcms\Core\Rendering\Internal;

use Kcms\Core\Result\PublicApi\Unrecoverable;
use Latte\CompileException;
use Latte\ContentType;
use Latte\Engine;
use Latte\Feature;
use Latte\Loaders\FileLoader;
use Latte\RuntimeException;
use Latte\TemplateNotFoundException;
use Psr\Log\LoggerInterface;

/**
 * Latte, configured for one content type (ADR 028). The renderers of
 * text and HTML share it.
 */
final readonly class TemplateEngine
{
    private Engine $engine;

    /**
     * @param ContentType::Html|ContentType::Text $contentType decides how values are escaped
     */
    public function __construct(
        private string $cacheDirectory,
        private string $templateRoot,
        private LoggerInterface $logger,
        string $contentType,
    ) {
        if (!str_starts_with($templateRoot, '/')) {
            throw new Unrecoverable(sprintf('The template root is an absolute path, but "%s" is not.', $templateRoot));
        }
        $this->engine = new Engine()
            ->setContentType($contentType)
            ->setFeature(Feature::StrictTypes)
            ->setFeature(Feature::StrictParsing)
            ->setLoader(new FileLoader($templateRoot))
            ->setCacheDirectory($cacheDirectory)
            // The cache directory is not yet separated per code generation
            // (ADR 028), so compiled templates are checked against their
            // source to never serve those of an older release.
            ->setAutoRefresh(true)
        ;
    }

    #[\NoDiscard]
    public function render(string $templatePath, object $state): RenderTemplateFailure|string
    {
        $template = TemplatePath::inside($this->templateRoot, $templatePath);
        // Latte creates only the last directory of the cache path.
        if (!is_dir($this->cacheDirectory) && !@mkdir($this->cacheDirectory, 0o775, true) && !is_dir($this->cacheDirectory)) {
            return $this->failed($template, RenderTemplateFailure::FileAccessFailed, null);
        }

        try {
            return $this->engine->renderToString($template->name, $state);
        } catch (TemplateNotFoundException $error) {
            return $this->failed($template, RenderTemplateFailure::TemplateMissing, $error);
        } catch (RuntimeException $error) {
            return $this->failed($template, RenderTemplateFailure::FileAccessFailed, $error);
        } catch (CompileException $error) {
            return $this->failed($template, RenderTemplateFailure::TemplateInvalid, $error);
        }
    }

    /**
     * Logs the engine's explanation, which callers never see.
     */
    #[\NoDiscard]
    private function failed(TemplatePath $template, RenderTemplateFailure $failure, ?\Exception $error): RenderTemplateFailure
    {
        $this->logger->error('Template rendering failed', ['template' => $template->name, 'failure' => $failure, 'exception' => $error, 'cacheDirectory' => $this->cacheDirectory]);

        return $failure;
    }
}
