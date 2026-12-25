import { MessagePage } from "@/components/message-page";

const ArtistLoadError: React.FC = () => (
    <MessagePage
        description="Something went wrong on our side. Reload the page to try again."
        title="This page didn't load"
    />
);

export { ArtistLoadError };
