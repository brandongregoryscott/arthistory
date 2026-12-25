import { RequestArtistButton } from "@/components/search/request-artist-button";

type WeeklyUpdatesButtonProps = {
    bg: string;
    color: string;
    id: string;
} & React.PropsWithChildren;

/** The large version, for artist pages. */
const WeeklyUpdatesButton: React.FC<WeeklyUpdatesButtonProps> = (props) => {
    const { bg, children, color, id } = props;

    return (
        <RequestArtistButton
            _disabled={{ opacity: 1 }}
            bg={bg}
            borderRadius="full"
            color={color}
            fontSize="17px"
            fontWeight="600"
            h="52px"
            id={id}
            mt="6"
            px="7"
            source="artist page">
            {children}
        </RequestArtistButton>
    );
};

export { WeeklyUpdatesButton };
