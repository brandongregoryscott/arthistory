import { DEFAULT_PALETTE } from "@repo/common";
import { HeroLoading } from "@/components/hero-loading";
import { MessagePage } from "@/components/message-page";
import { PageLayout } from "@/components/page-layout";
import { useGetArtistBySlug } from "@/hooks";
import { ArtistLoadError } from "./artist-load-error";
import { ArtistPage } from "./artist-page";

type ArtistBySlugProps = {
    slug: string;
};

/** For visitors arriving from a shared link. Links inside the site already know the artist's ID. */
const ArtistBySlug: React.FC<ArtistBySlugProps> = (props) => {
    const { slug } = props;
    const { data: artist, isLoading } = useGetArtistBySlug({ slug });

    if (isLoading) {
        return (
            <PageLayout
                hero={<HeroLoading label="Loading artist" />}
                palette={DEFAULT_PALETTE}
            />
        );
    }

    if (artist === undefined) {
        return <ArtistLoadError />;
    }

    if (artist === null) {
        return (
            <MessagePage
                description="Search for them above, or paste their Spotify link there to add them."
                title="Artist not found"
            />
        );
    }

    return <ArtistPage id={artist.id} />;
};

export { ArtistBySlug };
