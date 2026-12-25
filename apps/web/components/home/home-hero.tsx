import type { Home } from "@repo/common";
import { HeroLoading } from "@/components/hero-loading";
import { HeroMessage } from "@/components/hero-message";
import { FeaturedArtist } from "./featured-artist";

type HomeHeroProps = {
    featured: Home["featured"];
    isLoading: boolean;
};

const HomeHero: React.FC<HomeHeroProps> = (props) => {
    const { featured, isLoading } = props;

    if (isLoading) {
        return <HeroLoading label="Loading artists" />;
    }

    if (featured !== null) {
        return <FeaturedArtist artist={featured} />;
    }

    return (
        <HeroMessage
            description="Search for an artist to see their Spotify followers over time."
            title="See how an artist's following grew"
            titleMaxWidth="14ch"
        />
    );
};

export { HomeHero };
