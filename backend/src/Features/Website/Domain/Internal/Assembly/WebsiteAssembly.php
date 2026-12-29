<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal\Assembly;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Mail\PublicApi\Mailer;
use Kcms\Features\Website\DataAccess\Mail\SmtpContactMailer;
use Kcms\Features\Website\DataAccess\SqlContactStore;
use Kcms\Features\Website\DataAccess\SqlPageStore;
use Kcms\Features\Website\DataAccess\SqlSiteStore;
use Kcms\Features\Website\Domain\Internal\BlockCatalog;
use Kcms\Features\Website\Domain\Internal\BlockValidator;
use Kcms\Features\Website\Domain\Internal\ContactForm;
use Kcms\Features\Website\Domain\Internal\PageService;
use Kcms\Features\Website\Domain\Internal\SiteService;
use Psr\Log\LoggerInterface;

/**
 * Builds the internal objects of the Website feature (ADR 026).
 */
final class WebsiteAssembly
{
    private ?PageService $pages = null;

    private ?SiteService $site = null;

    private ?SqlPageStore $pageStore = null;

    public function __construct(
        private readonly Persistence $persistence,
        private readonly Clock $clock,
        private readonly LoggerInterface $logger,
        private readonly Mailer $mailer,
    ) {}

    public function pages(): PageService
    {
        $catalog = new BlockCatalog();

        return $this->pages ??= new PageService(
            $this->pageStore(),
            $catalog,
            new BlockValidator($catalog),
            $this->clock,
            $this->logger,
        );
    }

    public function contactForm(): ContactForm
    {
        return new ContactForm(
            $this->pages(),
            new SqlContactStore($this->persistence, $this->logger),
            new SmtpContactMailer($this->mailer, $this->logger),
            $this->clock,
            $this->logger,
        );
    }

    public function site(): SiteService
    {
        return $this->site ??= new SiteService(new SqlSiteStore($this->persistence, $this->logger), $this->pageStore(), $this->logger);
    }

    private function pageStore(): SqlPageStore
    {
        return $this->pageStore ??= new SqlPageStore($this->persistence, $this->logger);
    }
}
