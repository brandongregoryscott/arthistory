import type { ArtistPalette } from "@repo/common";
import type { PropsWithChildren } from "react";
import { DEFAULT_PALETTE } from "@repo/common";
import { HeroMessage } from "./hero-message";
import { PageLayout } from "./page-layout";

type MessagePageProps = {
    description: string;
    palette?: ArtistPalette;
    title: string;
} & PropsWithChildren;

/** A whole page for when there's nothing to show but an explanation. */
const MessagePage: React.FC<MessagePageProps> = (props) => {
    const { children, description, palette = DEFAULT_PALETTE, title } = props;

    return (
        <PageLayout
            hero={
                <HeroMessage description={description} title={title}>
                    {children}
                </HeroMessage>
            }
            palette={palette}
        />
    );
};

export { MessagePage };
