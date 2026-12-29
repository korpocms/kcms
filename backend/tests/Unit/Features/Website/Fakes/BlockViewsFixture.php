<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Website\Fakes;

use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Rendering\PublicApi\HtmlRenderer;
use Kcms\Core\Rendering\PublicApi\MarkdownRenderer;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Website\Domain\PublicApi\WebsiteFacade;
use Kcms\Features\Website\Presentation\Html\ViewModels\BlockViews;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Mail\Fixtures\MailFixtures;
use Kcms\Tests\Unit\Core\Mail\Fixtures\RecordingTransport;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use Psr\Log\NullLogger;

/**
 * The block views over a facade whose database cannot be reached: blocks
 * need it only for the events.
 */
final class BlockViewsFixture
{
    public static function create(HtmlRenderer $renderer, FixedUpcomingEvents $events = new FixedUpcomingEvents()): BlockViews
    {
        $directory = sys_get_temp_dir();
        $paths = ConfigurationFixtures::paths($directory, $directory, InstallationPaths::DEVELOPMENT_RELEASE);
        $website = new WebsiteFacade(
            new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), $directory, true),
            new FrozenClock(),
            new Security(new NullLogger()),
            new NullLogger(),
            $directory,
            $events,
            MailFixtures::mailer($paths, new RecordingTransport()),
        );

        return new BlockViews($renderer, new MarkdownRenderer(), $website);
    }
}
