import { DEFAULT_PALETTE } from "@repo/common";
import { HeroMessage } from "@/components/hero-message";
import { PageLayout } from "@/components/page-layout";

const ArtistLoadError: React.FC = () => (
    <PageLayout
        hero={
            <HeroMessage
                description="Something went wrong on our side. Reload the page to try again."
                title="This page didn't load"
            />
        }
        palette={DEFAULT_PALETTE}
    />
);

export { ArtistLoadError };
