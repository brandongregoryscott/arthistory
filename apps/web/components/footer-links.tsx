import type { LinkProps } from "@chakra-ui/react";
import { Link } from "@chakra-ui/react";

type FooterLinksProps = Pick<LinkProps, "color">;

const FooterLinks: React.FC<FooterLinksProps> = (props) => {
    const { color } = props;

    return (
        <>
            <Link
                color={color}
                href="https://github.com/brandongregoryscott/arthistory">
                GitHub
            </Link>
            <Link color={color} href="https://ko-fi.com/bscott">
                Buy me a coffee
            </Link>
            <Link color={color} href="mailto:contact@brandonscott.me">
                Contact
            </Link>
        </>
    );
};

export { FooterLinks };
