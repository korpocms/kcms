<?php

declare(strict_types=1);

namespace Kcms\Core\Rendering\PublicApi;

use Kcms\Core\Rendering\Internal\MarkdownSubset;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use League\CommonMark\Environment\Environment;
use League\CommonMark\Exception\AlreadyInitializedException;
use League\CommonMark\Exception\CommonMarkException;
use League\CommonMark\MarkdownConverter;

/**
 * Renders the text formatting that authors may use into HTML: paragraphs,
 * headings, bold, italic, links, lists, and quotes. Raw HTML appears as
 * the text it is, links to unsafe addresses such as "javascript:" lose
 * their address, and everything else of Markdown stays plain text.
 */
final readonly class MarkdownRenderer
{
    /** Deeper nesting than any text needs, but bounded for hostile input. */
    private const int MAX_NESTING = 20;

    private const int MAX_DELIMITERS_PER_LINE = 200;

    private MarkdownConverter $converter;

    public function __construct()
    {
        $environment = new Environment([
            'html_input' => 'escape',
            'allow_unsafe_links' => false,
            'max_nesting_level' => self::MAX_NESTING,
            'max_delimiters_per_line' => self::MAX_DELIMITERS_PER_LINE,
            // A line break the author typed stays one.
            'renderer' => ['soft_break' => "<br>\n"],
        ]);

        try {
            $environment->addExtension(new MarkdownSubset());
        } catch (AlreadyInitializedException $e) {
            throw new Unrecoverable('a new environment is not initialized', $e);
        }
        $this->converter = new MarkdownConverter($environment);
    }

    public function render(string $markdown): Html
    {
        try {
            return new Html($this->converter->convert(mb_scrub($markdown, 'UTF-8'))->getContent());
        } catch (CommonMarkException $e) {
            throw new Unrecoverable('valid UTF-8 always converts, because every text is valid Markdown', $e);
        }
    }
}
